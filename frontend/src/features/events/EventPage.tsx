import { ArrowLeft, CalendarDays, MapPin, Ticket } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Problem, Skeleton } from '../../components/ui';
import { useDeadline } from '../../hooks/useDeadline';
import { useResource } from '../../hooks/useResource';
import { useToast } from '../../store/toast';
import type { Booking, Event } from '../../types/domain';
import { formatDateTime, formatPrice, formatTickets } from '../../utils/format';
import { TicketDialog } from '../bookings/TicketDialog';
import { getEvent } from './api';
import { BookingDialog } from './BookingDialog';
import { eventPhoto } from './photos';

function EventDetails({ event, reload }: { event: Event; reload: () => void }) {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [ticket, setTicket] = useState<Booking | null>(null);
  const started = useDeadline(event.startsAt);
  const soldOut = event.availableSeats === 0;
  const notify = useToast();

  function booked(booking: Booking) {
    setBookingOpen(false);
    setTicket(booking);
    reload();
    notify(formatTickets(booking.tickets) + ' booked for ' + booking.event.name + '.');
  }

  return (
    <article aria-labelledby="event-title">
      <header className="page-heading">
        <span className="category-label">{event.category}</span>
        <h1 id="event-title">{event.name}</h1>
        <ul className="event-facts">
          <li><CalendarDays size={18} aria-hidden="true" /><time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time></li>
          <li><MapPin size={18} aria-hidden="true" />{event.venue}</li>
        </ul>
      </header>
      <div className="event-detail-layout">
        <div>
          <img className="event-detail-photo" src={event.imageUrl ?? eventPhoto(event.category)} alt="" width={760} height={380} />
          {event.description && <section className="event-description">
            <h2>About this event</h2>
            <p>{event.description}</p>
          </section>}
        </div>
        <section className="event-ticket-panel" aria-labelledby="event-tickets-title">
          <h2 id="event-tickets-title">Tickets</h2>
          <p><strong>{formatPrice(event.ticketPrice)}</strong> per ticket</p>
          {!started && !soldOut && <p aria-live="polite">{event.availableSeats} {event.availableSeats === 1 ? 'seat' : 'seats'} left</p>}
          <Button disabled={started || soldOut} onClick={() => setBookingOpen(true)}>
            <Ticket size={18} aria-hidden="true" />{started ? 'Event started' : soldOut ? 'Sold out' : 'Book tickets'}
          </Button>
        </section>
      </div>
      {bookingOpen && <BookingDialog event={event} onClose={() => setBookingOpen(false)} onBooked={booked} onConflict={reload} />}
      {ticket && <TicketDialog booking={ticket} onClose={() => setTicket(null)} />}
    </article>
  );
}

export function EventPage() {
  const { id = '' } = useParams();
  const backLink = useRef<HTMLAnchorElement>(null);
  const load = useCallback((signal: AbortSignal) => getEvent(id, signal), [id]);
  const { data, status, error, reload } = useResource(load, 'Could not load this event. Please try again.');
  const event = data?.id === id ? data : null;

  useEffect(() => { backLink.current?.focus(); }, [id]);

  return (
    <div className="interior-page event-page">
      <Link ref={backLink} to="/events" className="event-back-link"><ArrowLeft size={17} aria-hidden="true" />Back to events</Link>
      {event && <EventDetails key={event.id} event={event} reload={reload} />}
      {!event && status === 'loading' && <Skeleton label="Loading event" />}
      {status === 'error' && <div className="retry-block"><Problem>{error}</Problem>
        <Button tone="secondary" onClick={reload}>Try again</Button>
      </div>}
    </div>
  );
}
