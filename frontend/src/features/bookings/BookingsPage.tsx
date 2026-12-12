import { CalendarDays, Check, MapPin, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Button, EmptyState, Problem, Skeleton } from '../../components/ui';
import { useDeadline } from '../../hooks/useDeadline';
import { useResource } from '../../hooks/useResource';
import { useToast } from '../../store/toast';
import type { Booking } from '../../types/domain';
import { formatDateTime, formatPrice, formatTickets } from '../../utils/format';
import { eventPhoto } from '../events/photos';
import { cancelBooking, getBookings } from './api';
import { TicketDialog } from './TicketDialog';

function BookingCard({ booking, onCancel, onViewTicket }: {
  booking: Booking;
  onCancel: (value: Booking) => void;
  onViewTicket: (id: string) => void;
}) {
  const { event } = booking;
  const started = useDeadline(event.startsAt);
  const cancelled = booking.status === 'CANCELLED';

  return (
    <article className="booking-card" aria-label={event.name}>
      <img className="booking-photo" src={event.imageUrl ?? eventPhoto(event.category)} width={240} height={150} alt="" />
      <div className="booking-content">
        <h2>{event.name}</h2>
        <p className="event-detail"><CalendarDays size={16} aria-hidden="true" /><time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time></p>
        <p className="event-detail"><MapPin size={16} aria-hidden="true" />{event.venue}</p>
        <p className="event-detail"><Ticket size={16} aria-hidden="true" />{formatTickets(booking.tickets)} · {formatPrice(booking.totalPrice)} total</p>
      </div>
      <div className="booking-actions">
        <span className={cancelled ? 'badge badge--muted' : 'badge badge--green'}>
          {cancelled ? <X size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
          {cancelled ? 'Cancelled' : 'Confirmed'}
        </span>
        <div className="booking-action-buttons">
          <Button onClick={() => onViewTicket(booking.id)}>View ticket</Button>
          {!cancelled && !started && <Button tone="secondary" onClick={() => onCancel(booking)}>Cancel booking</Button>}
        </div>
      </div>
    </article>
  );
}

export function BookingsPage() {
  const bookings = useResource(getBookings, 'Could not load your bookings. Please try again.');
  const [selection, setSelection] = useState<Booking | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const ticket = bookings.data?.find((record) => record.id === ticketId);
  const notify = useToast();

  async function cancel() {
    if (!selection) return;
    await cancelBooking(selection.id);
    bookings.reload();
    notify('Your booking for ' + selection.event.name + ' was cancelled.');
  }

  return (
    <section className="interior-page">
      <header className="page-heading">
        <h1>My Bookings</h1><p>View your tickets and manage upcoming reservations.</p>
      </header>
      {bookings.status === 'loading' && <Skeleton label="Loading bookings" />}
      {bookings.status === 'error' && <div className="retry-block"><Problem>{bookings.error}</Problem>
        <Button tone="secondary" onClick={bookings.reload}>Try again</Button>
      </div>}
      {bookings.status === 'ready' && (bookings.data?.length
        ? <div className="list-grid">{bookings.data.map((booking) => (
          <BookingCard key={booking.id} booking={booking} onCancel={setSelection} onViewTicket={setTicketId} />
        ))}</div>
        : <EmptyState title="No bookings yet"><p>Your tickets will appear here after you book.</p>
          <Link to="/events" className="button button--primary">Explore events</Link>
        </EmptyState>)}
      {selection && <ConfirmDialog title="Cancel booking?" submitLabel="Confirm cancellation" onClose={() => setSelection(null)} onConfirm={cancel}
        fallbackError="Could not cancel this booking. Please try again.">
        <p>Cancel {formatTickets(selection.tickets)} for <strong>{selection.event.name}</strong>? Your seats will be available to book again.</p>
      </ConfirmDialog>}
      {ticket && <TicketDialog booking={ticket} onClose={() => setTicketId(null)} />}
    </section>
  );
}
