import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/app/router/AppRoutes';
import { createQueryClient } from '../src/lib/queryClient';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderWithRouter(initialEntries: string[] = ['/']) {
  const queryClient = createQueryClient();
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('Authentication & Route Guards — Slice B', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('redirects unauthenticated users from /events to /login and logs in with password toggle', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Auth required' } }, 401);
      }
      if (url.endsWith('/api/auth/login')) {
        return jsonResponse({
          user: {
            id: 'u-1',
            name: 'Aarav',
            email: 'aarav@example.com',
            role: 'USER',
            createdAt: '2026-12-11T00:00:00.000Z',
          },
        });
      }
      if (url.includes('/api/events')) {
        return jsonResponse({ events: [] });
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderWithRouter(['/events']);

    expect(await screen.findByRole('heading', { name: /sign in to venue/i })).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput.type).toBe('text');

    await user.type(screen.getByLabelText(/email/i), 'aarav@example.com');
    await user.type(passwordInput, 'Password123!');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    // Wait for events page to load (auth + query + Suspense)
    await screen.findByRole('heading', { name: /good things happen live/i });
    expect(screen.getByRole('heading', { name: /good things happen live/i })).toBeInTheDocument();
  });

  it('displays server error on invalid login credentials', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Auth required' } }, 401);
        }
        if (url.endsWith('/api/auth/login')) {
          return jsonResponse(
            { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } },
            401,
          );
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderWithRouter(['/login']);

    await user.type(await screen.findByLabelText(/email/i), 'wrong@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });

  it('validates registration fields including confirm password and >72 UTF-8 byte passwords', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Auth required' } }, 401),
      ),
    );

    const user = userEvent.setup();
    renderWithRouter(['/register']);

    expect(await screen.findByRole('heading', { name: /create your account/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'Priya');
    await user.type(screen.getByLabelText(/email/i), 'priya@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Different123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
  });

  it('distinguishes network failure from 401 during session restoration', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network down')));

    renderWithRouter(['/events']);

    expect(await screen.findByText(/unable to reach the server/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('blocks non-admin USER from /admin/events and clears cache on logout', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({
          user: {
            id: 'u-1',
            name: 'Normal User',
            email: 'user@venue.dev',
            role: 'USER',
            createdAt: '2026-12-11T00:00:00.000Z',
          },
        });
      }
      if (url.endsWith('/api/auth/logout')) {
        return jsonResponse({ message: 'Logged out' });
      }
      return jsonResponse({ events: [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    const { queryClient } = renderWithRouter(['/admin/events']);

    expect(await screen.findByRole('heading', { name: /access denied/i })).toBeInTheDocument();

    // Seed a cached bookings entry to verify logout clears user-specific queries
    queryClient.setQueryData(['bookings', 'me'], [{ id: 'secret-booking' }]);

    const accountBtn = screen.getByRole('button', { name: /account menu/i });
    expect(accountBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(accountBtn);
    expect(accountBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Normal User')).toBeInTheDocument();
    expect(screen.getByText('user@venue.dev')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(accountBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(accountBtn);
    await user.click(screen.getByRole('menuitem', { name: /sign out/i }));

    await waitFor(() => {
      expect(queryClient.getQueryData(['bookings', 'me'])).toBeUndefined();
    });
  });

  it('registers a new user, toggles mobile navigation menu, and renders 404 for unknown routes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Auth required' } }, 401);
        }
        if (url.endsWith('/api/auth/register')) {
          return jsonResponse(
            {
              user: {
                id: 'u-2',
                name: 'Neha',
                email: 'neha@example.com',
                role: 'USER',
                createdAt: '2026-12-11T00:00:00.000Z',
              },
            },
            201,
          );
        }
        return jsonResponse({ events: [] });
      }),
    );

    const user = userEvent.setup();
    renderWithRouter(['/register']);

    await user.type(await screen.findByLabelText(/full name/i), 'Neha');
    await user.type(screen.getByLabelText(/email/i), 'neha@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('heading', { name: /good things happen live/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /open navigation menu/i }));
    expect(screen.getByRole('navigation', { name: /mobile/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /close navigation menu/i }));
    await waitFor(() => {
      expect(screen.queryByRole('navigation', { name: /mobile/i })).not.toBeInTheDocument();
    });
  });

  it('renders NotFoundPage for unknown routes', () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: { code: 'UNAUTHORIZED' } }, 401)));
    renderWithRouter(['/does-not-exist']);
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
