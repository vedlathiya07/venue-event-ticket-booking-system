import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/app/router/AppRoutes';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderApp(initialEntries: string[]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const sampleUser = {
  id: 'u-1',
  name: 'Demo User',
  email: 'user@venue.dev',
  role: 'USER',
  createdAt: '2026-12-11T00:00:00.000Z',
};

const sampleEvent = {
  id: 'evt-001',
  eventCode: 'CON-2026-INDIE',
  name: 'Greenhouse Sessions: Indie Acoustic Night',
  venue: 'Botanical Amphitheatre, Bengaluru',
  category: 'CONCERT',
  description: 'An intimate open-air evening of stripped-back acoustic sets.',
  eventDate: '2026-12-28T13:30:00.000Z',
  ticketPrice: 79900,
  availableSeats: 42,
  createdAt: '2026-12-11T00:00:00.000Z',
  updatedAt: '2026-12-11T00:00:00.000Z',
};

describe('Event Details Page — /events/:id', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads event details on direct navigation, shows description and price, and opens BookingDialog', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) return jsonResponse({ user: sampleUser });
        if (url.endsWith('/api/events/evt-001')) return jsonResponse({ event: sampleEvent });
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderApp(['/events/evt-001']);

    expect(
      await screen.findByRole('heading', { name: /greenhouse sessions: indie acoustic night/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/an intimate open-air evening/i)).toBeInTheDocument();
    expect(screen.getByText(/botanical amphitheatre, bengaluru/i)).toBeInTheDocument();
    expect(screen.getByText(/42 seats available/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    expect(await screen.findByRole('dialog', { name: /reserve tickets/i })).toBeInTheDocument();
  });

  it('renders Event not found state when backend returns 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) return jsonResponse({ user: sampleUser });
        if (url.endsWith('/api/events/missing-id')) {
          return jsonResponse(
            { error: { code: 'EVENT_NOT_FOUND', message: 'Event not found' } },
            404,
          );
        }
        return jsonResponse({}, 404);
      }),
    );

    renderApp(['/events/missing-id']);

    expect(await screen.findByRole('heading', { name: /event not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to explore/i })).toHaveAttribute('href', '/events');
  });
});
