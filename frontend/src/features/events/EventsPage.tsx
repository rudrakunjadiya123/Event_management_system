import { ArrowDown, ArrowRight, CalendarDays, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, EmptyState, Field, Problem, Skeleton } from '../../components/ui';
import { useDeadline } from '../../hooks/useDeadline';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useResource } from '../../hooks/useResource';
import { useToast } from '../../store/toast';
import type { Booking, Event } from '../../types/domain';
import { formatDateTime, formatPrice, formatTickets } from '../../utils/format';
import { TicketDialog } from '../bookings/TicketDialog';
import { getEvents, type Filters } from './api';
import { BookingDialog } from './BookingDialog';
import { eventCategories } from './categories';
import { courtyard, eventPhoto } from './photos';

const initialFilters: Filters = { name: '', venue: '', category: '', startsFrom: '', startsTo: '', minPrice: '', maxPrice: '' };
const priceFormat = /^\d{1,10}(\.\d{1,2})?$/;

function toQuery(filters: Filters) {
  const query: Partial<Filters> = {};
  for (const key of ['name', 'venue', 'category', 'minPrice', 'maxPrice'] as const) {
    const value = filters[key].trim();
    if (value) query[key] = value;
  }
  if (filters.startsFrom) query.startsFrom = new Date(filters.startsFrom + 'T00:00:00.000').toISOString();
  if (filters.startsTo) query.startsTo = new Date(filters.startsTo + 'T23:59:59.999').toISOString();
  return query;
}

function hasValidRanges(filters: Filters) {
  const { startsFrom, startsTo, minPrice, maxPrice } = filters;
  const dateRange = startsFrom && startsTo && startsFrom > startsTo;
  const invalidPrice = [minPrice, maxPrice].some((value) => value && !priceFormat.test(value));
  const priceRange = minPrice && maxPrice && Number(minPrice) > Number(maxPrice);
  return !dateRange && !priceRange && !invalidPrice;
}

function EventCard({ event, onBook }: { event: Event; onBook: (value: Event) => void }) {
  const started = useDeadline(event.startsAt);
  const soldOut = event.availableSeats === 0;

  return (
    <article className="event-card" aria-label={event.name}>
      <div className="event-photo"><img src={event.imageUrl ?? eventPhoto(event.category)} alt="" width={760} height={380} loading="lazy" /></div>
      <div className="event-body">
        <div className="card-overline"><span className="category-label">{event.category}</span></div>
        <h3><Link className="event-card-link" to={'/events/' + event.id}>{event.name}</Link></h3>
        <p className="event-detail"><CalendarDays size={16} aria-hidden="true" /><time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time></p>
        <p className="event-detail"><MapPin size={16} aria-hidden="true" /><span>{event.venue}</span></p>
        <div className="event-bottom">
          <div><strong>{formatPrice(event.ticketPrice)}</strong>
            <div className={'seats-left' + (soldOut ? ' seats-left--none' : '')}>{event.availableSeats} {event.availableSeats === 1 ? 'seat' : 'seats'} left</div>
          </div>
          <Button tone="secondary" disabled={soldOut || started} onClick={() => onBook(event)}>
            {started ? 'Started' : soldOut ? 'Sold out' : 'Book'}
            {!started && !soldOut && <ArrowRight size={16} aria-hidden="true" />}
          </Button>
        </div>
      </div>
    </article>
  );
}

export function EventsPage() {
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [knownCategories, setKnownCategories] = useState(eventCategories);
  const [showFilters, setShowFilters] = useState(false);
  const [selection, setSelection] = useState<Event | null>(null);
  const [ticket, setTicket] = useState<Booking | null>(null);
  const notify = useToast();
  const name = useDebouncedValue(filters.name, 275);
  const venue = useDebouncedValue(filters.venue, 275);
  const { category, startsFrom, startsTo, minPrice, maxPrice } = filters;
  const rangesValid = hasValidRanges(filters);
  const query = useMemo(() => rangesValid ? toQuery({
    name, venue, category, startsFrom, startsTo, minPrice, maxPrice,
  }) : null, [name, venue, category, startsFrom, startsTo, minPrice, maxPrice, rangesValid]);
  const load = useCallback((signal: AbortSignal) => query ? getEvents(query, signal) : Promise.resolve([]), [query]);
  const events = useResource(load, 'Could not load events. Please try again.');
  const active = selection && (events.data?.find((event) => event.id === selection.id) ?? selection);
  const hasFilters = Object.values(filters).some((value) => value.trim());
  const activeExtraCount = [venue, startsFrom, startsTo, minPrice, maxPrice].filter(Boolean).length;

  useEffect(() => {
    if (events.data) {
      const values = events.data.map((event) => event.category);
      setKnownCategories((current) => [...new Set([...current, ...values])].sort((a, b) => a.localeCompare(b)));
    }
  }, [events.data]);

  function setFilter(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function booked(booking: Booking) {
    setSelection(null);
    setTicket(booking);
    events.reload();
    notify(formatTickets(booking.tickets) + ' booked for ' + booking.event.name + '.');
  }

  return (
    <>
      <section className="hero" style={{ backgroundImage: 'linear-gradient(90deg, #171811ed, #171811b0 38%, #17181105 88%), url(' + courtyard + ')' }}>
        <div className="hero-body">
          <h1>Make a night<br /><em>of it.</em></h1>
          <p>Discover live music, performances, and gatherings worth going out for.</p>
          <a href="#upcoming" className="button button--cream">Explore events<ArrowDown size={16} aria-hidden="true" /></a>
        </div>
      </section>
      <section id="upcoming" className="discovery" aria-labelledby="upcoming-title">
        <header className="section-heading">
          <h2 id="upcoming-title">Upcoming events</h2>
          {rangesValid && events.status === 'ready' && <p aria-live="polite">{events.data?.length ?? 0} {(events.data?.length ?? 0) === 1 ? 'event' : 'events'}</p>}
        </header>
        <div className="filter-bar" role="search" aria-label="Filter events">
          <label className="search-field">
            <span className="sr-only">Search events</span><Search size={19} aria-hidden="true" />
            <input type="search" placeholder="Search events by name" maxLength={120} value={filters.name} onChange={(event) => setFilter('name', event.target.value)} />
          </label>
          <div className="category-field">
            <label className="sr-only" htmlFor="event-category">Category</label>
            <select id="event-category" value={category} onChange={(event) => setFilter('category', event.target.value)}>
              <option value="">All categories</option>
              {knownCategories.map((item) => <option value={item} key={item}>{item}</option>)}
            </select>
          </div>
          <Button className="filter-button" tone={showFilters ? 'primary' : 'secondary'} aria-expanded={showFilters} aria-controls="extra-filters" onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontal size={17} aria-hidden="true" /> Filters{activeExtraCount > 0 && ' (' + activeExtraCount + ')'}
          </Button>
          {hasFilters && <Button className="clear-filters" tone="quiet" onClick={() => setFilters(initialFilters)}>Clear filters</Button>}
        </div>
        <div id="extra-filters" className="extra-filters" hidden={!showFilters}>
          <Field label="Venue">
            <input type="search" value={filters.venue} maxLength={120} onChange={(event) => setFilter('venue', event.target.value)} />
          </Field>
          <Field label="From date"><input type="date" value={startsFrom} onChange={(event) => setFilter('startsFrom', event.target.value)} /></Field>
          <Field label="To date"><input type="date" value={startsTo} onChange={(event) => setFilter('startsTo', event.target.value)} /></Field>
          <Field label="Minimum price"><input type="number" min="0" step="0.01" value={minPrice} onChange={(event) => setFilter('minPrice', event.target.value)} /></Field>
          <Field label="Maximum price"><input type="number" min="0" step="0.01" value={maxPrice} onChange={(event) => setFilter('maxPrice', event.target.value)} /></Field>
        </div>
        {!rangesValid && <Problem>Enter a valid date and price range. The minimum must be at or below the maximum.</Problem>}
        {rangesValid && events.status === 'loading' && <Skeleton label="Loading events" cards />}
        {rangesValid && events.status === 'error' && <div className="retry-block"><Problem>{events.error}</Problem>
          <Button tone="secondary" onClick={events.reload}>Try again</Button>
        </div>}
        {rangesValid && events.status === 'ready' && (events.data?.length
          ? <div className="event-grid">{events.data.map((event) => <EventCard key={event.id} event={event} onBook={setSelection} />)}</div>
          : <EmptyState title={hasFilters ? 'No events match your filters' : 'No upcoming events'}>{hasFilters && <p>Try another search or clear your filters.</p>}</EmptyState>)}
      </section>
      {active && <BookingDialog key={active.id} event={active} onClose={() => setSelection(null)} onBooked={booked} onConflict={events.reload} />}
      {ticket && <TicketDialog booking={ticket} onClose={() => setTicket(null)} />}
    </>
  );
}
