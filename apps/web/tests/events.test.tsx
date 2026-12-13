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

const sampleEvents = [
  {
    id: 'evt-1',
    eventCode: 'CON-2026-INDIE',
    name: 'Greenhouse Sessions',
    venue: 'Botanical Amphitheatre, Bengaluru',
    category: 'CONCERT',
    description: 'Intimate acoustic evening.',
    eventDate: '2026-12-25T18:00:00.000Z',
    ticketPrice: 45000,
    availableSeats: 120,
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  },
  {
    id: 'evt-2',
    eventCode: 'WKS-2026-CERAM',
    name: 'Stoneware Intensive',
    venue: 'Kiln Studio, Ahmedabad',
    category: 'WORKSHOP',
    description: null,
    eventDate: '2026-12-28T11:00:00.000Z',
    ticketPrice: 0,
    availableSeats: 0,
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
  },
];

function renderEvents(initialEntry = '/events') {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Event Discovery — Slice C', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('displays upcoming events, formatted prices, seat counts, and disables sold-out Book button', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({
            user: {
              id: 'u-1',
              name: 'Aarav',
              email: 'aarav@example.com',
              role: 'USER',
              createdAt: '2026-12-10T00:00:00.000Z',
            },
          });
        }
        if (url.includes('/api/events')) {
          return jsonResponse({ events: sampleEvents });
        }
        return jsonResponse({}, 404);
      }),
    );

    renderEvents();

    // Wait for events page to load (auth + query + Suspense)
    await screen.findByRole('heading', { name: /good things happen live/i });

    expect(await screen.findByText('Greenhouse Sessions')).toBeInTheDocument();
    expect(screen.getByText('₹450.00')).toBeInTheDocument();
    expect(screen.getByText(/120 seats available/i)).toBeInTheDocument();

    expect(screen.getByText('Stoneware Intensive')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book|sold out/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
  });

  it('connects name, venue, and category filters to /api/events/search and supports empty state', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({
          user: {
            id: 'u-1',
            name: 'Aarav',
            email: 'aarav@example.com',
            role: 'USER',
            createdAt: '2026-12-10T00:00:00.000Z',
          },
        });
      }
      if (url.includes('/api/events/search')) {
        return jsonResponse({ events: [] });
      }
      if (url.endsWith('/api/events')) {
        return jsonResponse({ events: sampleEvents });
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderEvents();

    // Wait for events page to load (auth + query + Suspense)
    await screen.findByRole('heading', { name: /good things happen live/i });

    expect(await screen.findByText('Greenhouse Sessions')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search by event name/i), 'Nonexistent');
    await user.click(screen.getByRole('combobox', { name: /category/i }));
    await user.click(screen.getByRole('option', { name: 'Concert' }));

    await waitFor(() => {
      const searchCalls = fetchMock.mock.calls.filter((c) =>
        String(c[0]).includes('/api/events/search'),
      );
      expect(searchCalls.length).toBeGreaterThan(0);
      const lastUrl = String(searchCalls[searchCalls.length - 1]![0]);
      expect(lastUrl).toContain('name=Nonexistent');
      expect(lastUrl).toContain('category=CONCERT');
    });

    expect(await screen.findByText(/no upcoming events match your filters/i)).toBeInTheDocument();
  });

  it('sanitizes invalid URL query parameters without crashing or sending invalid category', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return jsonResponse({
          user: {
            id: 'u-1',
            name: 'Aarav',
            email: 'aarav@example.com',
            role: 'USER',
            createdAt: '2026-12-10T00:00:00.000Z',
          },
        });
      }
      if (url.includes('/api/events/search') && url.includes('INVALID_CAT')) {
        return jsonResponse(
          { error: { code: 'VALIDATION_ERROR', message: 'Invalid category' } },
          400,
        );
      }
      return jsonResponse({ events: sampleEvents });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderEvents('/events?category=INVALID_CAT&minPrice=abc');

    expect(await screen.findByText('Greenhouse Sessions')).toBeInTheDocument();
    expect(screen.queryByText(/could not load events/i)).not.toBeInTheDocument();
  });

  it('handles started events, inverted price range validation, and Retry recovery after failure', async () => {
    let shouldFail = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return jsonResponse({
            user: {
              id: 'u-1',
              name: 'Aarav',
              email: 'aarav@example.com',
              role: 'USER',
              createdAt: '2026-12-10T00:00:00.000Z',
            },
          });
        }
        if (shouldFail) {
          return jsonResponse({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Server error' } }, 500);
        }
        return jsonResponse({
          events: [
            {
              ...sampleEvents[0],
              eventDate: '2020-01-01T10:00:00.000Z', // Started event
            },
          ],
        });
      }),
    );

    const user = userEvent.setup();
    renderEvents();

    expect(
      await screen.findByText(/could not load events/i, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    shouldFail = false;
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByRole('button', { name: /event started/i })).toBeDisabled();

    // Expand Date & price filters and test inverted price range
    await user.click(screen.getByRole('button', { name: /date & price/i }));
    await user.type(screen.getByLabelText(/min price/i), '900');
    await user.type(screen.getByLabelText(/max price/i), '200');
    expect(await screen.findByText(/minimum price cannot exceed maximum price/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(screen.queryByText(/minimum price cannot exceed maximum price/i)).not.toBeInTheDocument();
  });
});
