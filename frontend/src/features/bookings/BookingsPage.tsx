import { CalendarDays, Check, MapPin, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Badge, Button, Card, EmptyState, PageHeader, Price, Problem, Skeleton } from '../../components/ui';
import { useDeadline } from '../../hooks/useDeadline';
import { useResource } from '../../hooks/useResource';
import { useToast } from '../../store/toast';
import type { Booking } from '../../types/domain';
import { formatDateTime, formatTickets } from '../../utils/format';
import { EventImage } from '../events/EventImage';
import { cancelBooking, getBookings } from './api';
import { TicketDialog } from './TicketDialog';
import './bookings.css';

const filters = [
  { value: 'ALL', label: 'All' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CANCELLED', label: 'Cancelled' },
] as const;
type BookingFilter = typeof filters[number]['value'];

function BookingCard({ booking, onCancel, onViewTicket }: {
  booking: Booking;
  onCancel: (value: Booking) => void;
  onViewTicket: (id: string) => void;
}) {
  const { event } = booking;
  const started = useDeadline(event.startsAt);
  const cancelled = booking.status === 'CANCELLED';

  return (
    <Card className="booking-card" aria-label={event.name}>
      <EventImage className="booking-photo" event={event} width={240} height={150} loading="lazy" />
      <div className="booking-content">
        <h2>{event.name}</h2>
        <p className="booking-meta"><CalendarDays size={16} aria-hidden="true" /><time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time></p>
        <p className="booking-meta"><MapPin size={16} aria-hidden="true" />{event.venue}</p>
        <div className="booking-cost">
          <span><Ticket size={16} aria-hidden="true" />{formatTickets(booking.tickets)}</span>
          <Price value={booking.totalPrice}> total</Price>
        </div>
      </div>
      <div className="booking-actions">
        <Badge tone={cancelled ? 'neutral' : started ? 'primary' : 'success'}>
          {cancelled ? <X size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
          {cancelled ? 'Cancelled' : started ? 'Confirmed · Past event' : 'Confirmed'}
        </Badge>
        <div className="booking-action-buttons">
          <Button onClick={() => onViewTicket(booking.id)}>View ticket</Button>
          {!cancelled && !started && <Button tone="secondary" onClick={() => onCancel(booking)}>Cancel booking</Button>}
        </div>
      </div>
    </Card>
  );
}

export function BookingsPage() {
  const bookings = useResource(getBookings, 'Could not load your bookings. Please try again.');
  const [selection, setSelection] = useState<Booking | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [filter, setFilter] = useState<BookingFilter>('ALL');
  const shown = bookings.data?.filter(({ status }) => filter === 'ALL' || status === filter);
  const ticket = bookings.data?.find((record) => record.id === ticketId);
  const notify = useToast();

  async function cancel() {
    if (!selection) return;
    await cancelBooking(selection.id);
    bookings.reload();
    notify('Your booking for ' + selection.event.name + ' was cancelled.');
  }

  return (
    <section className="interior-page booking-page">
      <PageHeader title="My Bookings" description="View your tickets and manage upcoming reservations." />
      {bookings.data && <div className="booking-filters">
        <div className="booking-status-filters" role="group" aria-label="Filter bookings by status">
          {filters.map(({ value, label }) => (
            <Button key={value} tone="quiet" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label}<span aria-hidden="true">{bookings.data?.filter(({ status }) => value === 'ALL' || status === value).length}</span>
            </Button>
          ))}
        </div>
        <p className="booking-count" aria-live="polite">{shown?.length} {shown?.length === 1 ? 'booking' : 'bookings'}</p>
      </div>}
      {bookings.status === 'loading' && !bookings.data && <Skeleton label="Loading bookings" />}
      {bookings.status === 'error' && <div className="retry-block"><Problem>{bookings.error}</Problem>
        <Button tone="secondary" onClick={bookings.reload}>Try again</Button>
      </div>}
      {bookings.data && (shown?.length
        ? <div className="list-grid">{shown.map((booking) => (
          <BookingCard key={booking.id} booking={booking} onCancel={setSelection} onViewTicket={setTicketId} />
        ))}</div>
        : <EmptyState title={filter === 'ALL' ? 'No bookings yet' : 'No ' + filter.toLowerCase() + ' bookings'}>
          {filter === 'ALL' ? <><p>Your tickets will appear here after you book.</p>
            <Link to="/events" className="button button--primary">Explore events</Link></>
            : <Button tone="secondary" onClick={() => setFilter('ALL')}>View all bookings</Button>}
        </EmptyState>)}
      {selection && <ConfirmDialog title="Cancel booking?" submitLabel="Confirm cancellation" onClose={() => setSelection(null)} onConfirm={cancel}
        keepLabel="Keep booking" fallbackError="Could not cancel this booking. Please try again.">
        <p>Cancel {formatTickets(selection.tickets)} for <strong>{selection.event.name}</strong>? The tickets will be invalid for admission and the seats will be returned to availability.</p>
      </ConfirmDialog>}
      {ticket && <TicketDialog booking={ticket} onClose={() => setTicketId(null)} />}
    </section>
  );
}
