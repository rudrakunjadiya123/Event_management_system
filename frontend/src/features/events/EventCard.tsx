import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Price } from '../../components/ui';
import { useDeadline } from '../../hooks/useDeadline';
import type { Event } from '../../types/domain';
import { formatDateTime } from '../../utils/format';
import { EventImage } from './EventImage';

export function EventMetadata({ event }: { event: Pick<Event, 'startsAt' | 'venue'> }) {
  return (
    <ul className="event-metadata">
      <li><CalendarDays size={17} aria-hidden="true" /><time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time></li>
      <li><MapPin size={17} aria-hidden="true" /><span>{event.venue}</span></li>
    </ul>
  );
}

export function seatLabel(seats: number) {
  return seats + (seats === 1 ? ' seat left' : ' seats left');
}

export function EventCard({ event, search, onBook }: { event: Event; search: string; onBook: (event: Event) => void }) {
  const started = useDeadline(event.startsAt);
  const soldOut = event.availableSeats === 0;
  const availabilityTone = soldOut ? ' sold-out' : event.availableSeats <= 5 ? ' low-availability' : '';

  return (
    <Card className="discovery-card" aria-label={event.name}>
      <EventImage className="discovery-card-photo" event={event} loading="lazy" />
      <div className="discovery-card-content">
        <Badge tone="primary" className="discovery-category">{event.category}</Badge>
        <h3><Link to={{ pathname: '/events/' + event.id, search }} state={{ fromDiscovery: true }}>{event.name}</Link></h3>
        <EventMetadata event={event} />
        <div className="discovery-card-footer">
          <div className="discovery-pricing">
            <Price value={event.ticketPrice} />
            <span className={'seats-left' + availabilityTone}>{seatLabel(event.availableSeats)}</span>
          </div>
          <Button tone="secondary" disabled={started || soldOut} onClick={() => onBook(event)}>
            {started ? 'Started' : soldOut ? 'Sold out' : 'Book'}
            {!started && !soldOut && <ArrowRight size={17} aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </Card>
  );
}
