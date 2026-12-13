import type { InternalAxiosRequestConfig } from 'axios';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../../src/App';

type Reply = { status: number; data?: unknown };
const { route } = vi.hoisted(() => ({
  route: vi.fn<(request: InternalAxiosRequestConfig) => Reply | Promise<Reply>>(),
}));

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
const event = {
  id: '36dd9890-d5ac-42a5-8a54-03e68dac1d88',
  eventCode: 'BLUE-HOUR', name: 'Blue Hour Sessions', venue: 'Atlas Hall',
  category: 'Music', startsAt: '2099-08-10T14:30:00Z', ticketPrice: '275.50', availableSeats: 3,
  description: 'An evening of acoustic sets.',
};
const filteredHref = '/events?name=Blue+Hour&category=Music&startsFrom=2099-08-09';
const noInstance = '9d03a1f1-f008-4040-8b31-f80facd561d8';

function matchMobile(mobile: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: mobile, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
}

function start(path: string) {
  window.history.replaceState(null, '', path);
  render(<App />);
  return userEvent.setup();
}

beforeEach(() => {
  matchMobile(false);
  route.mockReset();
  route.mockImplementation(({ url }) => {
    if (url === '/auth/refresh') return { status: 200, data: { user: member, accessToken: 'demo-token' } };
    if (url === '/events' || url === '/events/search') return { status: 200, data: { events: [event] } };
    if (url === '/events/' + event.id) return { status: 200, data: { event } };
    return { status: 404, data: { error: { code: 'EVENT_NOT_FOUND', message: 'Event not found.' } } };
  });
});

afterEach(() => vi.unstubAllGlobals());

it('restores bookmarked filters from the URL and removes them individually', async () => {
  const user = start(filteredHref);
  await screen.findByRole('article', { name: event.name });
  expect(screen.getByRole('searchbox', { name: 'Search events' })).toHaveValue('Blue Hour');
  expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('Music');
  expect(screen.getByLabelText('From date')).toHaveValue('2099-08-09');
  const request = route.mock.calls.map(([value]) => value).find((value) => value.url === '/events/search');
  expect(request?.params).toEqual({
    name: 'Blue Hour', category: 'Music', startsFrom: new Date('2099-08-09T00:00:00').toISOString(),
  });
  await user.click(screen.getByRole('button', { name: 'Remove category filter' }));
  expect(new URLSearchParams(window.location.search).get('category')).toBeNull();
  expect(new URLSearchParams(window.location.search).get('name')).toBe('Blue Hour');
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(window.location.search).toBe('');
  expect(screen.getByRole('searchbox', { name: 'Search events' })).toHaveValue('');
});

it('keeps both filter changes made before the router renders', async () => {
  start('/events');
  await screen.findByRole('article', { name: event.name });
  const search = screen.getByRole('searchbox', { name: 'Search events' });
  const category = screen.getByRole('combobox', { name: 'Category' });

  act(() => {
    fireEvent.change(search, { target: { value: 'Blue Hour' } });
    fireEvent.change(category, { target: { value: 'Music' } });
  });

  expect(Object.fromEntries(new URLSearchParams(window.location.search))).toMatchObject({ name: 'Blue Hour', category: 'Music' });
  await waitFor(() => expect(route.mock.calls.some(([request]) =>
    request.url === '/events/search' && request.params.name === 'Blue Hour' && request.params.category === 'Music')).toBe(true));
});

it('keeps newer results when the previous filter request finishes late', async () => {
  let finishPrevious!: (response: Reply) => void;
  const previous = new Promise<Reply>((resolve) => { finishPrevious = resolve; });
  const original = route.getMockImplementation()!;
  const latest = { ...event, name: 'New search result' };
  route.mockImplementation((request) => {
    if (request.url !== '/events/search') return original(request);
    if (request.params.name === 'Previous') return previous;
    return { status: 200, data: { events: [latest] } };
  });
  start('/events');
  await screen.findByRole('article', { name: event.name });
  const search = screen.getByRole('searchbox', { name: 'Search events' });
  fireEvent.change(search, { target: { value: 'Previous' } });
  await waitFor(() => expect(route.mock.calls.some(([request]) => request.params?.name === 'Previous')).toBe(true));
  fireEvent.change(search, { target: { value: 'New' } });
  await screen.findByRole('article', { name: latest.name });

  await act(async () => {
    finishPrevious({ status: 200, data: { events: [event] } });
    await previous;
  });
  expect(screen.getByRole('article', { name: latest.name })).toBeVisible();
  expect(screen.queryByRole('article', { name: event.name })).not.toBeInTheDocument();
});

it('preserves discovery filters through a detail visit and the Back to events link', async () => {
  const user = start(filteredHref);
  const card = await screen.findByRole('article', { name: event.name });
  await user.click(within(card).getByRole('link', { name: event.name }));
  expect(await screen.findByRole('heading', { name: event.name })).toBeVisible();
  const back = screen.getByRole('link', { name: 'Back to events' });
  expect(back).toHaveAttribute('href', filteredHref + '#upcoming');
  await user.click(back);
  expect(screen.getByRole('searchbox', { name: 'Search events' })).toHaveValue('Blue Hour');
});

it('keeps mobile filter edits local until Apply and resets them explicitly', async () => {
  matchMobile(true);
  const user = start('/events');
  await screen.findByRole('article', { name: event.name });
  await user.click(screen.getByRole('button', { name: /^filters/i }));
  const sheet = screen.getByRole('dialog', { name: 'Filter events' });
  await user.type(within(sheet).getByRole('searchbox', { name: 'Venue' }), 'Atlas');
  expect(window.location.search).toBe('');
  await user.click(within(sheet).getByRole('button', { name: 'Apply filters' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(new URLSearchParams(window.location.search).get('venue')).toBe('Atlas');
  await waitFor(() => expect(route.mock.calls.some(([request]) => request.params?.venue === 'Atlas')).toBe(true));

  await user.click(screen.getByRole('button', { name: /^filters/i }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset filters' }));
  expect(within(screen.getByRole('dialog')).getByRole('searchbox', { name: 'Venue' })).toHaveValue('');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Apply filters' }));
  expect(window.location.search).toBe('');
});

it('shows an unavailable event state with a way back when the event no longer exists', async () => {
  start('/events/' + noInstance);
  expect(await screen.findByRole('heading', { name: 'Event unavailable' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Back to events' })).toHaveAttribute('href', '/events');
  expect(screen.queryByRole('button', { name: 'Book tickets' })).toBeNull();
});

it('explains fractional ticket input and prevents submitting it', async () => {
  const user = start('/events');
  const card = await screen.findByRole('article', { name: event.name });
  await user.click(within(card).getByRole('button', { name: 'Book' }));
  const dialog = screen.getByRole('dialog', { name: 'Book tickets' });
  const input = within(dialog).getByRole('spinbutton', { name: 'Tickets' });
  fireEvent.change(input, { target: { value: '1.5' } });
  expect(input).toHaveAccessibleDescription(/choose a whole number from 1 to 3 tickets/i);
  expect(within(dialog).getByRole('button', { name: 'Confirm booking' })).toBeDisabled();
  expect(route.mock.calls.some(([request]) => request.url?.endsWith('/book'))).toBe(false);
});
