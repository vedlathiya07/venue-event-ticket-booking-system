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

const sampleBookings = [
  {
    id: 'bkg-1',
    bookingReference: 'VEN-UP123',
    eventId: 'evt-1',
    tickets: 2,
    ticketPriceAtBooking: 45000,
    totalPrice: 90000,
    status: 'CONFIRMED',
    bookedAt: '2026-12-12T10:00:00.000Z',
    cancelledAt: null,
    canCancel: true,
    event: {
      id: 'evt-1',
      eventCode: 'CON-1',
      name: 'Greenhouse Sessions',
      venue: 'Bengaluru',
      category: 'CONCERT',
      eventDate: '2027-01-25T18:00:00.000Z',
      deleted: false,
    },
  },
  {
    id: 'bkg-2',
    bookingReference: 'VEN-CAN99',
    eventId: 'evt-2',
    tickets: 1,
    ticketPriceAtBooking: 65000,
    totalPrice: 65000,
    status: 'CANCELLED',
    bookedAt: '2026-12-10T10:00:00.000Z',
    cancelledAt: '2026-12-11T10:00:00.000Z',
    canCancel: false,
    event: {
      id: 'evt-2',
      eventCode: 'THE-1',
      name: 'The Glass Conservatory',
      venue: 'Mumbai',
      category: 'THEATRE',
      eventDate: '2027-02-10T19:00:00.000Z',
      deleted: false,
    },
  },
];

function renderMyBookings() {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/my-bookings']}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('My Bookings & Cancellation — Slice E', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists bookings with historical prices, shows Cancel only when canCancel is true, and confirms cancellation', async () => {
    let cancelled = false;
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
      if (url.endsWith('/api/bookings/me')) {
        return jsonResponse({
          bookings: cancelled
            ? [{ ...sampleBookings[0], status: 'CANCELLED', canCancel: false, cancelledAt: '2026-12-13T10:00:00.000Z' }, sampleBookings[1]]
            : sampleBookings,
        });
      }
      if (url.endsWith('/api/bookings/bkg-1/cancel') && init?.method === 'POST') {
        cancelled = true;
        return jsonResponse({
          booking: { ...sampleBookings[0], status: 'CANCELLED', cancelledAt: '2026-12-13T10:00:00.000Z' },
          availableSeats: 120,
        });
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderMyBookings();

    expect(await screen.findByText('VEN-UP123')).toBeInTheDocument();
    expect(screen.getByText('₹900.00')).toBeInTheDocument();
    expect(screen.getByText('VEN-CAN99')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]!);
    expect(await screen.findByRole('dialog', { name: /cancel reservation/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByText(/booking cancelled/i)).toBeInTheDocument();
    });
  });

  it('shows empty state with link to Explore when user has no bookings', async () => {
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
        if (url.endsWith('/api/bookings/me')) {
          return jsonResponse({ bookings: [] });
        }
        return jsonResponse({}, 404);
      }),
    );

    renderMyBookings();
    expect(await screen.findByText(/you have no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /explore events/i })).toBeInTheDocument();
  });

  it('filters bookings by status tabs and surfaces cancellation conflict errors', async () => {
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
        if (url.endsWith('/api/bookings/me')) {
          return jsonResponse({ bookings: sampleBookings });
        }
        if (url.endsWith('/api/bookings/bkg-1/cancel') && init?.method === 'POST') {
          return jsonResponse(
            {
              error: {
                code: 'EVENT_ALREADY_STARTED',
                message: 'Tickets can no longer be cancelled because the event has started.',
              },
            },
            409,
          );
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderMyBookings();

    expect(await screen.findByText('VEN-UP123')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Cancelled' }));
    expect(screen.queryByText('VEN-UP123')).not.toBeInTheDocument();
    expect(screen.getByText('VEN-CAN99')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Upcoming' }));
    expect(screen.getByText('VEN-UP123')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));
    expect(
      await screen.findByText(/tickets can no longer be cancelled because the event has started/i),
    ).toBeInTheDocument();
  });
});
