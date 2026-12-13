import { ArrowLeft, CalendarX2, Ticket } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Badge, Button, Price, Problem } from '../../components/ui';
import { useDeadline } from '../../hooks/useDeadline';
import { useResource } from '../../hooks/useResource';
import type { Event } from '../../types/domain';
import { getEvent } from './api';
import { EventBooking } from './EventBooking';
import { EventMetadata, seatLabel } from './EventCard';
import { EventImage } from './EventImage';
import './events.css';

function EventDetails({ event, reload, refreshing }: { event: Event; reload: () => void; refreshing: boolean }) {
  const [bookingOpen, setBookingOpen] = useState(false);
  const started = useDeadline(event.startsAt);
  const soldOut = event.availableSeats === 0;
  const status = started ? 'Event started' : soldOut ? 'Sold out' : seatLabel(event.availableSeats);

  return (
    <article aria-labelledby="event-title" className="event-detail">
      <header className="event-detail-heading">
        <Badge tone="primary">{event.category}</Badge>
        <h1 id="event-title">{event.name}</h1>
        <EventMetadata event={event} />
      </header>
      <div className="event-detail-layout">
        <div>
          <EventImage className="event-detail-picture" event={event} fetchPriority="high" />
          {event.description && (
            <section className="event-detail-description" aria-labelledby="event-description">
              <h2 id="event-description">About this event</h2>
              <p>{event.description}</p>
            </section>
          )}
        </div>
        <aside className="event-ticket-summary" aria-labelledby="event-tickets-title">
          <h2 id="event-tickets-title">Tickets</h2>
          <p className="event-ticket-price"><Price value={event.ticketPrice} /><span>per ticket</span></p>
          <p aria-live="polite">
            <Badge tone={started || soldOut ? 'neutral' : event.availableSeats <= 5 ? 'warning' : 'success'}>{status}</Badge>
          </p>
          <Button disabled={started || soldOut} onClick={() => {
            if (Date.parse(event.startsAt) > Date.now()) setBookingOpen(true);
          }}>
            <Ticket size={19} aria-hidden="true" />{started || soldOut ? status : 'Book tickets'}
          </Button>
        </aside>
      </div>
      {bookingOpen && <EventBooking event={event} updating={refreshing} onClose={() => setBookingOpen(false)} onInventoryChanged={reload} />}
    </article>
  );
}

export function EventPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const backLink = useRef<HTMLAnchorElement>(null);
  const load = useCallback(async (signal: AbortSignal) => ({ id, event: await getEvent(id, signal) }), [id]);
  const { data, status, error, reload } = useResource(load, 'Could not load this event. Please try again.');
  const result = data?.id === id ? data : null;
  const fromDiscovery = Boolean(location.search || location.state?.fromDiscovery);
  const back = { pathname: '/events', search: location.search, hash: fromDiscovery ? '#upcoming' : '' };

  useEffect(() => { backLink.current?.focus(); }, [id]);

  return (
    <div className="event-detail-page">
      <Link ref={backLink} to={back} className="event-return-link">
        <ArrowLeft size={18} aria-hidden="true" />Back to events
      </Link>
      {result?.event && <EventDetails key={result.id} event={result.event} reload={reload} refreshing={status === 'loading'} />}
      {!result && status !== 'error' && (
        <div className="event-detail-placeholder" role="status" aria-label="Loading event">
          <div aria-hidden="true" /><div aria-hidden="true" />
        </div>
      )}
      {result && !result.event && (
        <section className="event-detail-state">
          <CalendarX2 size={28} aria-hidden="true" />
          <h1>Event unavailable</h1>
          <p>This event could not be found. You can find more events in Explore.</p>
        </section>
      )}
      {status === 'error' && (
        <section className="event-detail-state">
          {!result?.event && <h1>Couldn’t load this event</h1>}
          <Problem>{error}</Problem>
          <Button tone="secondary" onClick={reload}>Try again</Button>
        </section>
      )}
    </div>
  );
}
