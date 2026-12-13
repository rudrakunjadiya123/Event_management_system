import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookingsPage } from '../../src/features/bookings/BookingsPage';
import { TicketDialog } from '../../src/features/bookings/TicketDialog';
import { Shell } from '../../src/layouts/Shell';
import { ToastProvider } from '../../src/store/toast';
import type { Booking } from '../../src/types/domain';

const { getBookings } = vi.hoisted(() => ({ getBookings: vi.fn() }));
vi.mock('../../src/features/bookings/api', () => ({ getBookings, cancelBooking: vi.fn() }));
vi.mock('../../src/store/auth', () => ({ useAuth: () => ({ user: { name: 'Maya Rao', role: 'USER' } }) }));

const event = {
  id: 'event-confirmed', eventCode: 'EVT-001', name: 'Evening Strings', category: 'Concert', venue: 'Nila Courtyard',
  startsAt: '2099-04-15T13:30:00Z', availableSeats: 5, ticketPrice: '750.00',
};
const confirmed: Booking = {
  id: 'booking-123', eventId: event.id, event, status: 'CONFIRMED', tickets: 2, totalPrice: '1500.00',
  bookedAt: '2099-04-14T10:00:00Z', cancelledAt: null,
};
const cancelled: Booking = {
  ...confirmed, id: 'booking-456', status: 'CANCELLED', cancelledAt: '2099-04-14T12:00:00Z',
  event: { ...event, name: 'The Paper Lantern' },
};

function showBookings() {
  const user = userEvent.setup();
  render(<BrowserRouter><ToastProvider><BookingsPage /></ToastProvider></BrowserRouter>);
  return user;
}

beforeEach(() => getBookings.mockResolvedValue([confirmed, cancelled]));

describe('booking history and digital passes', () => {
  it('filters by persisted status and keeps the original booking total', async () => {
    const user = showBookings();
    await screen.findByRole('article', { name: confirmed.event.name });
    await user.click(screen.getByRole('button', { name: /^cancelled/i }));
    expect(screen.getByRole('button', { name: /^cancelled/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('article', { name: confirmed.event.name })).not.toBeInTheDocument();
    const record = screen.getByRole('article', { name: cancelled.event.name });
    expect(record).toHaveTextContent('₹1,500.00');
    expect(within(record).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^all/i }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('puts initial focus on the safe action in the cancellation dialog', async () => {
    const user = showBookings();
    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Keep booking' })).toHaveFocus();
  });

  it('copies a cancelled ticket reference and shows it is invalid for admission', async () => {
    const user = userEvent.setup();
    const clipboard = vi.spyOn(navigator.clipboard, 'writeText');
    render(<TicketDialog booking={cancelled} onClose={vi.fn()} />);
    const dialog = within(screen.getByRole('dialog', { name: 'Your ticket' }));
    expect(dialog.queryByRole('img', { name: 'Booking QR code' })).not.toBeInTheDocument();
    expect(dialog.getByText(/invalid for admission/i)).toBeVisible();
    await user.click(dialog.getByRole('button', { name: 'Copy reference' }));
    expect(clipboard).toHaveBeenCalledWith(cancelled.id);
    expect(dialog.getByRole('status')).toHaveTextContent(/reference copied/i);
    clipboard.mockRestore();
  });
});

it('closes the mobile navigation on Escape and restores trigger focus', async () => {
  const user = userEvent.setup();
  render(<BrowserRouter><Shell /></BrowserRouter>);
  const trigger = screen.getByRole('button', { name: 'Open menu' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await user.click(trigger);
  expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('link', { name: 'My Bookings' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
  expect(screen.getByRole('button', { name: 'Open menu' })).toHaveFocus();
});
