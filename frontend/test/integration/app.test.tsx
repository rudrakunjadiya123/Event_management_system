import type { InternalAxiosRequestConfig } from 'axios';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { api, setSession } from '../../src/lib/api';

type Reply = { status: number; data?: unknown };
const { route } = vi.hoisted(() => ({ route: vi.fn<(request: InternalAxiosRequestConfig) => Reply | Promise<Reply>>() }));

// Replace network I/O while preserving the production Axios instance and interceptors.
vi.mock('axios', async (original) => {
  const library = await original<typeof import('axios')>();
  return {
    ...library,
    default: Object.assign(library.default.bind(null), library.default, {
      create: (config: Parameters<typeof library.default.create>[0]) => library.default.create({
        ...config,
        adapter: async (request) => {
          const { status, data } = await route(request);
          const response = { status, data, statusText: String(status), headers: {}, config: request };
          if (status >= 400) throw new library.AxiosError('Request failed', 'ERR_BAD_REQUEST', request, undefined, response);
          return response;
        },
      }),
    }),
  };
});

const member = { id: 'member-1', name: 'Reva Rao', email: 'reva@example.test', role: 'USER' };
const upcoming = {
  id: 'event-a', eventCode: 'JAZZ', name: 'Late Night Jazz', venue: 'The Courtyard',
  category: 'Music', startsAt: '2099-09-15T19:30:00Z', ticketPrice: '275.50', availableSeats: 3,
};
const old = { ...upcoming, id: 'event-old', name: 'Started show', startsAt: '2000-03-15T19:30:00Z' };
const soldOut = { ...upcoming, id: 'event-out', name: 'Sold-out show', availableSeats: 0 };
const booking = {
  id: 'booking-a', eventId: upcoming.id, event: upcoming, tickets: 2, totalPrice: '551.00',
  bookedAt: '2099-09-01T11:00:00Z', status: 'CONFIRMED', cancelledAt: null,
};
const parse = (request: InternalAxiosRequestConfig): unknown => typeof request.data === 'string' ? JSON.parse(request.data) : request.data;

function start(path: string) {
  window.history.replaceState(null, '', path);
  render(<App />);
  return userEvent.setup();
}

beforeEach(() => {
  setSession(null);
  route.mockReset();
  route.mockImplementation(({ url }) => {
    if (url === '/auth/refresh') return { status: 200, data: { user: member, accessToken: 'demo-token' } };
    if (url === '/events' || url === '/events/search') return { status: 200, data: { events: [upcoming, old, soldOut] } };
    if (url === '/bookings/me') return { status: 200, data: { bookings: [booking] } };
    return { status: 404 };
  });
});

describe('account and route guards', () => {
  it('redirects a signed-out visit to login and validates input before posting', async () => {
    route.mockResolvedValue({ status: 401 });
    const user = start('/bookings');
    const formButton = await screen.findByRole('button', { name: /^log in$/i });
    await user.click(formButton);
    expect(screen.getByText(/enter (a|your) email/i)).toBeVisible();
    expect(screen.getByText(/enter (a|your) password/i)).toBeVisible();
    expect(route.mock.calls.map(([request]) => request.url)).toEqual(['/auth/refresh']);
  });

  it('restores a session on reload and refuses a member direct access to admin', async () => {
    start('/admin');
    expect(await screen.findByRole('heading', { name: /access denied/i })).toBeVisible();
    expect(screen.queryByRole('link', { name: /^admin$/i })).toBeNull();
  });

  it('clears the expired session when refresh fails', async () => {
    let refreshCount = 0;
    route.mockImplementation(({ url }) => {
      if (url === '/auth/refresh' && ++refreshCount === 1) {
        return { status: 200, data: { user: member, accessToken: 'old-token' } };
      }
      return { status: 401 };
    });
    start('/events');
    expect(await screen.findByRole('button', { name: /^log in$/i })).toBeVisible();
    expect(refreshCount).toBe(2);
    expect(route.mock.calls.find(([request]) => request.url === '/events')?.[0].headers.get('Authorization')).toBe('Bearer old-token');
  });

  it('does not replay a booking under a different account returned by a refresh', async () => {
    let refreshCount = 0;
    route.mockImplementation(({ url }) => {
      if (url === '/auth/refresh') {
        refreshCount++;
        const user = refreshCount === 1 ? member : { ...member, id: 'member-2', name: 'Noor Das' };
        return { status: 200, data: { user, accessToken: 'user-token-' + refreshCount } };
      }
      if (url === '/events') return { status: 200, data: { events: [upcoming] } };
      if (url === '/events/event-a/book') {
        return refreshCount === 1 ? { status: 401 } : { status: 201, data: { booking } };
      }
      return { status: 404 };
    });
    const user = start('/events');
    const card = await screen.findByRole('article', { name: upcoming.name });
    await user.click(within(card).getByRole('button', { name: /^book$/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('button', { name: /^log in$/i })).toBeVisible();
    const attempts = route.mock.calls.filter(([request]) => request.url === '/events/event-a/book');
    expect(attempts).toHaveLength(1);
    expect(attempts[0][0].headers.get('Authorization')).toBe('Bearer user-token-1');
  });

  it('attaches the bearer token to the authenticated account endpoint', async () => {
    setSession({ user: { ...member, role: 'USER' }, accessToken: 'account-token' });
    route.mockResolvedValue({ status: 200, data: { user: member } });
    await api.get('/auth/me');
    expect(route.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer account-token');
  });

  it('refreshes an expired token once for the protected account endpoint', async () => {
    setSession({ user: { ...member, role: 'USER' }, accessToken: 'expired' });
    route.mockImplementation(({ url, headers }) => {
      if (url === '/auth/refresh') return { status: 200, data: { user: member, accessToken: 'fresh' } };
      return headers.get('Authorization') === 'Bearer fresh' ? { status: 200, data: { user: member } } : { status: 401 };
    });

    const result = await api.get('/auth/me');
    expect(result.data).toEqual({ user: member });
    expect(route.mock.calls.map(([request]) => request.url)).toEqual(['/auth/me', '/auth/refresh', '/auth/me']);
    expect(route.mock.calls[1][0].headers.get('Authorization')).toBeUndefined();
  });

  it('links server-side registration feedback to the field and preserves the entered form', async () => {
    const emailError = 'Enter a valid email address.';
    route.mockImplementation(({ url }) => url === '/auth/register'
      ? { status: 400, data: { error: { code: 'INVALID_INPUT', message: 'Check the submitted fields and try again.', fields: { email: [emailError] } } } }
      : { status: 401 });

    const user = start('/register');
    const email = await screen.findByRole('textbox', { name: 'Email address' });
    const name = screen.getByRole('textbox', { name: 'Full name' });
    const password = screen.getByLabelText('Password', { exact: true });
    await user.type(name, 'Reva Rao');
    await user.type(email, 'reva@example.123');
    await user.type(password, 'local-test-password');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText(emailError)).toBeVisible();
    expect(email).toHaveFocus();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription(emailError);
    expect(email).toHaveValue('reva@example.123');
    expect(name).toHaveValue('Reva Rao');
    expect(password).toHaveValue('local-test-password');
  });

  it('refreshes once for concurrent 401s and leaves a forbidden response alone', async () => {
    setSession({ user: { ...member, role: 'USER' }, accessToken: 'expired' });
    route.mockImplementation(({ url, headers }) => {
      if (url === '/auth/refresh') return { status: 200, data: { user: member, accessToken: 'fresh' } };
      if (url === '/events/admin') return { status: 403 };
      return headers.get('Authorization') === 'Bearer fresh' ? { status: 200 } : { status: 401 };
    });
    await Promise.all([api.get('/events'), api.get('/bookings/me')]);
    await expect(api.get('/events/admin')).rejects.toMatchObject({ response: { status: 403 } });
    const calls = route.mock.calls.map(([request]) => request.url);
    expect(calls.filter((url) => url === '/auth/refresh')).toHaveLength(1);
    expect(calls.filter((url) => url === '/events')).toHaveLength(2);
    expect(calls.filter((url) => url === '/bookings/me')).toHaveLength(2);
  });
});

describe('event discovery and booking', () => {
  it('opens an event page with its description and lets the customer book from it', async () => {
    const description = 'An intimate set of jazz standards in the courtyard.';
    route.mockImplementation(({ url }) => {
      if (url === '/auth/refresh') return { status: 200, data: { user: member, accessToken: 'demo-token' } };
      if (url === '/events') return { status: 200, data: { events: [upcoming] } };
      if (url === '/events/event-a') return { status: 200, data: { event: { ...upcoming, description } } };
      if (url === '/events/event-a/book') return { status: 201, data: { booking } };
      return { status: 404 };
    });
    const user = start('/events');
    await user.click(await screen.findByRole('link', { name: upcoming.name }));
    expect(window.location.pathname).toBe('/events/event-a');
    expect(await screen.findByRole('heading', { level: 1, name: upcoming.name })).toBeVisible();
    expect(screen.getByText(description)).toBeVisible();
    await user.click(screen.getByRole('button', { name: /book tickets/i }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByText(booking.id)).toBeVisible();
  });

  it('disables booking for sold-out and started events', async () => {
    start('/events');
    for (const name of [soldOut.name, old.name]) {
      const card = await screen.findByRole('article', { name });
      expect(within(card).getByRole('button', { name: /sold out|started/i })).toBeDisabled();
    }
  });

  it('filters by event name and shows empty results with a reset', async () => {
    route.mockImplementation(({ url }) => {
      if (url === '/auth/refresh') return { status: 200, data: { user: member, accessToken: 'demo-token' } };
      return { status: 200, data: { events: url === '/events/search' ? [] : [upcoming] } };
    });
    const user = start('/events');
    expect(await screen.findByRole('article', { name: upcoming.name })).toBeVisible();
    await user.type(screen.getByRole('searchbox', { name: /search events/i }), 'String quartet');
    expect(await screen.findByText(/no events match/i)).toBeVisible();
    expect(route.mock.calls.some(([request]) =>
      request.url === '/events/search' && request.params?.name === 'String quartet')).toBe(true);
    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(await screen.findByRole('article', { name: upcoming.name })).toBeVisible();
  });

  it('reports errors and allows retry after a loading state', async () => {
    let settle: (reply: Reply) => void = () => undefined;
    let lists = 0;
    route.mockImplementation(({ url }) => {
      if (url === '/auth/refresh') return { status: 200, data: { user: member, accessToken: 'demo-token' } };
      if (++lists === 1) return new Promise((resolve) => { settle = resolve; });
      return { status: 200, data: { events: [upcoming] } };
    });
    const user = start('/events');
    expect(await screen.findByRole('status', { name: /loading events/i })).toBeVisible();
    await act(async () => { settle({ status: 503 }); });
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load events/i);
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('article', { name: upcoming.name })).toBeVisible();
  });

  it('books from the keyboard and opens a ticket with the persisted booking reference', async () => {
    const base = route.getMockImplementation();
    route.mockImplementation((request) => {
      if (request.url?.endsWith('/book')) return { status: 201, data: { booking } };
      return base!(request);
    });
    const user = start('/events');
    const card = await screen.findByRole('article', { name: upcoming.name });
    within(card).getByRole('button', { name: /^book$/i }).focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByRole('spinbutton', { name: /^tickets$/i }), { target: { value: '2' } });
    expect(within(dialog).getByText(/551\.00/)).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: /^confirm booking$/i }));
    const ticket = await screen.findByRole('dialog', { name: 'Your ticket' });
    expect(within(ticket).getByRole('heading', { name: upcoming.name })).toBeVisible();
    expect(within(ticket).getByText(upcoming.venue)).toBeVisible();
    expect(within(ticket).getByText(booking.id)).toBeVisible();
    expect(within(ticket).getByText('Show time')).toBeVisible();
    expect(within(ticket).getByText('Date')).toBeVisible();
    expect(within(ticket).getByRole('img', { name: 'Booking QR code' })).toBeVisible();
    await user.click(within(ticket).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const request = route.mock.calls.map(([value]) => value).find((value) => value.url === '/events/event-a/book');
    expect(request && parse(request)).toEqual({ tickets: 2 });
    expect(route.mock.calls.filter(([value]) => value.url === '/events')).toHaveLength(2);
  });
});

describe('bookings and admin forms', () => {
  it('reopens booked tickets from My Bookings and marks cancelled tickets clearly', async () => {
    const cancelled = { ...booking, id: 'booking-out', event: soldOut, status: 'CANCELLED' };
    const base = route.getMockImplementation();
    route.mockImplementation((request) => request.url === '/bookings/me'
      ? { status: 200, data: { bookings: [booking, cancelled] } }
      : base!(request));

    const user = start('/bookings');
    const record = await screen.findByRole('article', { name: upcoming.name });
    await user.click(within(record).getByRole('button', { name: 'View ticket' }));
    const ticket = screen.getByRole('dialog', { name: 'Your ticket' });
    expect(within(ticket).getByText(booking.id)).toBeVisible();
    expect(within(ticket).getByRole('img', { name: 'Booking QR code' })).toBeVisible();
    await user.click(within(ticket).getByRole('button', { name: 'Done' }));

    const oldRecord = screen.getByRole('article', { name: soldOut.name });
    await user.click(within(oldRecord).getByRole('button', { name: 'View ticket' }));
    const cancelledTicket = screen.getByRole('dialog', { name: 'Your ticket' });
    expect(within(cancelledTicket).getByText('Cancelled', { exact: true })).toBeVisible();
    expect(within(cancelledTicket).getByText(cancelled.id)).toBeVisible();
    expect(within(cancelledTicket).queryByRole('img', { name: 'Booking QR code' })).toBeNull();
  });

  it('prompts for confirmation and gives a cancel action only to eligible bookings', async () => {
    const expired = { ...booking, id: 'booking-old', event: old };
    const cancelled = { ...booking, id: 'booking-out', event: soldOut, status: 'CANCELLED' };
    let current = [booking, expired, cancelled];
    const base = route.getMockImplementation();
    route.mockImplementation((request) => {
      if (request.url === '/bookings/me') return { status: 200, data: { bookings: current } };
      if (request.url === '/bookings/booking-a/cancel') {
        current = [{ ...booking, status: 'CANCELLED' }, expired, cancelled];
        return { status: 200, data: { booking: current[0] } };
      }
      return base!(request);
    });
    const user = start('/bookings');
    const action = await screen.findByRole('button', { name: /cancel booking/i });
    expect(screen.getAllByRole('button', { name: /cancel booking/i })).toHaveLength(1);
    await user.click(action);
    expect(route.mock.calls.some(([request]) => request.url?.endsWith('/cancel'))).toBe(false);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm cancellation/i }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /cancel booking/i })).toBeNull());
    expect(screen.getByRole('article', { name: upcoming.name })).toHaveTextContent(/cancelled/i);
  });

  it('creates an event from a category dropdown without sending an event code', async () => {
    route.mockImplementation((request) => {
      if (request.url === '/auth/refresh') {
        return { status: 200, data: { user: { ...member, role: 'ADMIN' }, accessToken: 'demo-token' } };
      }
      if (request.url === '/events' && request.method === 'post') {
        return { status: 201, data: { event: { ...upcoming, category: 'Arts' } } };
      }
      return { status: 200, data: { events: [upcoming] } };
    });
    const user = start('/admin');
    await user.click(await screen.findByRole('button', { name: 'Create event' }));
    const form = within(screen.getByRole('dialog', { name: 'Create event' }));
    await user.selectOptions(form.getByRole('combobox', { name: 'Category' }), 'Arts');
    expect(form.queryByLabelText('Event code')).toBeNull();
    await user.type(form.getByLabelText('Event name'), 'Ceramics workshop');
    await user.type(form.getByLabelText('Venue'), 'Studio');
    await user.type(form.getByLabelText(/description/i), 'Make and glaze a small ceramic bowl.');
    fireEvent.change(form.getByLabelText('Start date and time'), { target: { value: '2099-09-15T19:30' } });
    await user.type(form.getByLabelText('Ticket price'), '50');
    await user.type(form.getByLabelText('Available seats'), '10');
    await user.click(form.getByRole('button', { name: 'Save event' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const created = route.mock.calls.map(([request]) => request).find((request) => request.method === 'post' && request.url === '/events');
    const payload = created && parse(created);
    expect(payload).toMatchObject({
      name: 'Ceramics workshop', category: 'Arts', availableSeats: 10, description: 'Make and glaze a small ceramic bowl.',
    });
    expect(payload).not.toHaveProperty('eventCode');
  });

  it('opens the admin edit form with current details and keeps inventory out of edits', async () => {
    route.mockImplementation(({ url }) => ({
      status: 200,
      data: url === '/auth/refresh'
        ? { user: { ...member, role: 'ADMIN' }, accessToken: 'demo-token' }
        : { events: [{ ...upcoming, category: 'Stage' }] },
    }));
    const user = start('/admin');
    const eventRow = await screen.findByRole('row', { name: upcoming.name });
    await user.click(within(eventRow).getByRole('button', { name: /^edit$/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('textbox', { name: /event name/i })).toHaveValue(upcoming.name);
    expect(within(dialog).getByRole('combobox', { name: 'Category' })).toHaveValue('Stage');
    expect(within(dialog).getByLabelText('Event code')).toHaveAttribute('readonly');
    expect(within(dialog).queryByLabelText(/available seats/i)).toBeNull();
  });
});
