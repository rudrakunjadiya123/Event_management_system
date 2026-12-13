import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { AdminPage } from '../../src/features/admin/AdminPage';
import { addSeats, getAdminEvents } from '../../src/features/admin/api';
import { AuthPage } from '../../src/features/auth/components/AuthPage';
import { ToastProvider } from '../../src/store/toast';
import type { Event } from '../../src/types/domain';

vi.mock('../../src/features/admin/api', () => ({
  addSeats: vi.fn(), createEvent: vi.fn(), deleteEvent: vi.fn(), getAdminEvents: vi.fn(), updateEvent: vi.fn(),
}));
const state = vi.hoisted(() => ({ user: null as { id: string; name: string; email: string; role: 'USER' } | null }));
vi.mock('../../src/store/auth', () => ({ useAuth: () => ({ user: state.user, initializing: false }) }));

const listing: Event = {
  id: 'event-1', eventCode: 'JAZZ-01', name: 'Jazz in the Courtyard', venue: 'The Glasshouse',
  category: 'Music', startsAt: '2099-08-21T13:30:00Z', ticketPrice: '850.00', availableSeats: 12,
  description: 'A live quartet in the courtyard.', imageUrl: null,
};

function admin() {
  render(<ToastProvider><AdminPage /></ToastProvider>);
  return userEvent.setup();
}

beforeEach(() => {
  vi.clearAllMocks();
  state.user = null;
  vi.mocked(getAdminEvents).mockResolvedValue([listing]);
});

it('organizes managed events with table headers and actions in each event row', async () => {
  admin();
  const table = await screen.findByRole('table', { name: 'Events' });
  for (const label of ['Event', 'Category', 'Schedule & venue', 'Price', 'Availability', 'Actions']) {
    expect(within(table).getByRole('columnheader', { name: label })).toBeVisible();
  }
  const row = within(table).getByRole('row', { name: listing.name });
  expect(within(row).getByText(listing.eventCode)).toBeVisible();
  expect(within(row).getByText(listing.venue)).toBeVisible();
  for (const name of ['Edit', 'Add seats', 'Delete']) expect(within(row).getByRole('button', { name })).toBeEnabled();
});

it('protects a draft on close and returns to the entered value on Keep editing', async () => {
  const user = admin();
  await user.click(screen.getByRole('button', { name: 'Create event' }));
  const editor = within(screen.getByRole('dialog', { name: 'Create event' }));
  await user.type(editor.getByRole('textbox', { name: 'Event name' }), 'Ceramics at dusk');
  await user.click(editor.getByRole('button', { name: 'Cancel' }));

  expect(editor.getByRole('heading', { name: 'Discard unsaved changes?' })).toBeVisible();
  const keepEditing = editor.getByRole('button', { name: 'Keep editing' });
  expect(keepEditing).toHaveFocus();
  await user.click(keepEditing);
  expect(editor.getByRole('textbox', { name: 'Event name' })).toHaveValue('Ceramics at dusk');
  expect(editor.getByRole('button', { name: 'Cancel' })).toHaveFocus();

  await user.click(editor.getByRole('button', { name: 'Close dialog' }));
  await user.click(editor.getByRole('button', { name: 'Discard changes' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('previews resulting availability and sends only the additional seat count', async () => {
  vi.mocked(addSeats).mockResolvedValue({ ...listing, availableSeats: 15 });
  const user = admin();
  await user.click(await screen.findByRole('button', { name: 'Add seats' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Add seats' }));
  const amount = dialog.getByRole('spinbutton', { name: 'Seats to add' });
  const preview = dialog.getByRole('status', { name: 'Availability preview' });
  expect(preview).toHaveTextContent('12');
  await user.type(amount, '3');
  expect(preview).toHaveTextContent('15');
  await user.click(dialog.getByRole('button', { name: 'Add seats' }));
  expect(addSeats).toHaveBeenCalledExactlyOnceWith(listing.id, 3);
});

it('focuses the invalid sign-in field and associates its inline error', async () => {
  render(<MemoryRouter><AuthPage mode="login" /></MemoryRouter>);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Log in' }));

  const email = screen.getByRole('textbox', { name: 'Email address' });
  expect(email).toHaveFocus();
  expect(email).toHaveAttribute('aria-invalid', 'true');
  expect(email).toHaveAccessibleDescription('Enter your email address.');
});

function Destination() {
  const { pathname, search } = useLocation();
  return <h1>{pathname + search}</h1>;
}

it.each([
  ['/events?category=Music', '/events?category=Music'],
  ['/events/77830bf4-79c5-44e8-80b7-16fe707d9be9', '/events/77830bf4-79c5-44e8-80b7-16fe707d9be9'],
  ['//untrusted.example/events', '/events'],
])('safely resumes %s at %s after login', async (returnTo, expected) => {
  state.user = { id: 'member', name: 'Reva Rao', email: 'reva@example.test', role: 'USER' };
  render(<MemoryRouter initialEntries={[{ pathname: '/login', state: { returnTo } }]}>
    <Routes><Route path="/login" element={<AuthPage mode="login" />} /><Route path="*" element={<Destination />} /></Routes>
  </MemoryRouter>);
  expect(await screen.findByRole('heading', { name: expected })).toBeVisible();
});
