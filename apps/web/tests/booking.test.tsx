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

const sampleEvent = {
  id: 'evt-1',
  eventCode: 'CON-2026-INDIE',
  name: 'Greenhouse Sessions',
  venue: 'Botanical Amphitheatre, Bengaluru',
  category: 'CONCERT',
  description: null,
  eventDate: '2026-12-25T18:00:00.000Z',
  ticketPrice: 45000,
  availableSeats: 5,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

function renderBookingFlow() {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/events']}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Booking Dialog & Confirmation — Slice D', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens booking dialog, updates quantity/total, and shows booking reference on confirmation', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
      if (url.endsWith('/api/events')) {
        return jsonResponse({ events: [sampleEvent] });
      }
      if (url.endsWith('/api/events/evt-1/book') && init?.method === 'POST') {
        return jsonResponse(
          {
            booking: {
              id: 'bkg-1',
              bookingReference: 'VEN-ABC123',
              userId: 'u-1',
              eventId: 'evt-1',
              tickets: 2,
              ticketPriceAtBooking: 45000,
              totalPrice: 90000,
              status: 'CONFIRMED',
              bookedAt: '2026-12-15T12:00:00.000Z',
              cancelledAt: null,
            },
          },
          201,
        );
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderBookingFlow();

    // Wait for events page to load (auth + query + Suspense)
    await screen.findByRole('heading', { name: /good things happen live/i });

    await user.click(await screen.findByRole('button', { name: /^book$/i }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText(/no online payment is collected/i)).toBeInTheDocument();

    // Increment quantity to 2 -> total becomes ₹900.00
    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    expect(screen.getByText('₹900.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm reservation/i }));

    expect(await screen.findByText('VEN-ABC123')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view my bookings/i })).toBeInTheDocument();
  });

  it('handles 409 INSUFFICIENT_SEATS and network ambiguity safely', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
        if (url.endsWith('/api/events')) {
          return jsonResponse({ events: [sampleEvent] });
        }
        if (url.endsWith('/api/events/evt-1/book') && init?.method === 'POST') {
          return jsonResponse(
            {
              error: {
                code: 'INSUFFICIENT_SEATS',
                message: 'Not enough seats available for this event',
              },
            },
            409,
          );
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderBookingFlow();

    // Wait for events page to load (auth + query + Suspense)
    await screen.findByRole('heading', { name: /good things happen live/i });

    await user.click(await screen.findByRole('button', { name: /^book$/i }));
    await user.click(screen.getByRole('button', { name: /confirm reservation/i }));

    await waitFor(() => {
      expect(screen.getByText(/not enough seats available/i)).toBeInTheDocument();
    });
  });

  it('warns user to check My Bookings on ambiguous network failure and clamps typed ticket input', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
        if (url.endsWith('/api/events')) {
          return jsonResponse({ events: [sampleEvent] });
        }
        if (url.endsWith('/api/events/evt-1/book') && init?.method === 'POST') {
          throw new TypeError('Network interrupted');
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderBookingFlow();

    // Wait for events page to load (auth + query + Suspense)
    await screen.findByRole('heading', { name: /good things happen live/i });

    await user.click(await screen.findByRole('button', { name: /^book$/i }));
    const input = screen.getByLabelText(/number of tickets/i) as HTMLInputElement;
    await user.clear(input);
    await user.type(input, '99');
    expect(input.value).toBe('5'); // Clamped to availableSeats = 5

    await user.click(screen.getByRole('button', { name: /confirm reservation/i }));
    expect(await screen.findByText(/please check my bookings before trying again/i)).toBeInTheDocument();
  });
});
