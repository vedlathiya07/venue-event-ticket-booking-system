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

const adminUser = {
  id: 'admin-1',
  name: 'Venue Admin',
  email: 'admin@venue.dev',
  role: 'ADMIN',
  createdAt: '2026-12-10T00:00:00.000Z',
};

const sampleEvent = {
  id: 'evt-1',
  eventCode: 'CON-2026-INDIE',
  name: 'Greenhouse Sessions',
  venue: 'Botanical Amphitheatre, Bengaluru',
  category: 'CONCERT',
  description: 'Acoustic night',
  eventDate: '2027-01-25T18:00:00.000Z',
  ticketPrice: 45000,
  availableSeats: 120,
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

function renderAdmin(initialEntries: string[]) {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Administrator Event Management — Slice F', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists events, opens Add Seats dialog with live preview, and handles delete conflict', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) return jsonResponse({ user: adminUser });
      if (url.includes('/api/events') && (!init?.method || init.method === 'GET')) {
        return jsonResponse({ events: [sampleEvent] });
      }
      if (url.endsWith('/api/events/evt-1/add-seats') && init?.method === 'POST') {
        return jsonResponse({ event: { ...sampleEvent, availableSeats: 150 } });
      }
      if (url.endsWith('/api/events/evt-1') && init?.method === 'DELETE') {
        return jsonResponse(
          {
            error: {
              code: 'EVENT_HAS_ACTIVE_BOOKINGS',
              message: 'Cannot delete an upcoming event that has confirmed bookings',
            },
          },
          409,
        );
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAdmin(['/admin/events']);

    expect(await screen.findByRole('heading', { name: /manage events/i })).toBeInTheDocument();
    expect(await screen.findAllByText('CON-2026-INDIE')).not.toHaveLength(0);

    // Add seats dialog
    await user.click(screen.getAllByRole('button', { name: /add seats/i })[0]!);
    expect(await screen.findByRole('dialog', { name: /add seats/i })).toBeInTheDocument();

    const seatsInput = screen.getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '30');
    expect(screen.getByText(/resulting inventory:\s*150/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm seats/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Delete dialog -> 409 EVENT_HAS_ACTIVE_BOOKINGS via desktop action menu
    await user.click(screen.getByRole('button', { name: /more actions for greenhouse sessions/i }));
    await user.click(screen.getByRole('menuitem', { name: /delete event/i }));
    expect(await screen.findByRole('dialog', { name: /delete event/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(await screen.findByText(/cannot delete an upcoming event that has confirmed bookings/i)).toBeInTheDocument();
  });

  it('creates an event converting rupees to paise and navigates back', async () => {
    let capturedBody: unknown = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) return jsonResponse({ user: adminUser });
        if (url.endsWith('/api/events') && init?.method === 'POST') {
          capturedBody = JSON.parse(String(init.body));
          return jsonResponse({ event: sampleEvent }, 201);
        }
        if (url.includes('/api/events')) return jsonResponse({ events: [sampleEvent] });
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderAdmin(['/admin/events/new']);

    expect(await screen.findByRole('heading', { name: /create event/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'CON-2026-NEW');
    await user.type(screen.getByLabelText(/event name/i), 'New Concert');
    await user.type(screen.getByLabelText(/venue/i), 'Main Hall');
    await user.click(screen.getByRole('button', { name: /date & time/i }));
    await user.click(screen.getByRole('button', { name: /next month/i }));
    const dayButtons = screen.getAllByRole('button', { name: /15/i });
    await user.click(dayButtons[0]!);
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '500.50');
    await user.clear(screen.getByLabelText(/available seats/i));
    await user.type(screen.getByLabelText(/available seats/i), '80');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(capturedBody).toMatchObject({
        eventCode: 'CON-2026-NEW',
        name: 'New Concert',
        venue: 'Main Hall',
        ticketPrice: 50050,
        availableSeats: 80,
      });
    });
  });

  it('prepopulates edit event form, omits availableSeats on PUT, and surfaces duplicate code error', async () => {
    let putBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) return jsonResponse({ user: adminUser });
        if (url.endsWith('/api/events') && (!init?.method || init.method === 'GET')) {
          return jsonResponse({ events: [sampleEvent] });
        }
        if (url.endsWith('/api/events/evt-1') && init?.method === 'PUT') {
          putBody = JSON.parse(String(init.body)) as Record<string, unknown>;
          return jsonResponse(
            {
              error: {
                code: 'EVENT_CODE_ALREADY_EXISTS',
                message: 'An event with this event code already exists',
              },
            },
            409,
          );
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderAdmin(['/admin/events/evt-1/edit']);

    expect(await screen.findByRole('heading', { name: /edit event/i })).toBeInTheDocument();
    expect(screen.getByDisplayValue('CON-2026-INDIE')).toBeInTheDocument();
    expect(screen.getByDisplayValue('450.00')).toBeInTheDocument();
    expect(screen.queryByLabelText(/available seats/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText(/an event with this event code already exists/i)).toBeInTheDocument();
    expect(putBody).not.toBeNull();
    expect(putBody).not.toHaveProperty('availableSeats');
  });
});
