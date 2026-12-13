import { ArrowDown } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Button, EmptyState, Problem } from '../../components/ui';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useResource } from '../../hooks/useResource';
import type { Event } from '../../types/domain';
import { getEvents, type Filters } from './api';
import { eventCategories } from './categories';
import { EventBooking } from './EventBooking';
import { EventCard } from './EventCard';
import { EventFilterControls } from './EventFilterControls';
import { filterKeys, readFilters, requestFilters, validateExtraFilters } from './filters';
import { courtyard } from './photos';
import './events.css';

function DiscoverySkeleton() {
  return (
    <div className="discovery-grid" role="status" aria-label="Loading events">
      {Array.from({ length: 3 }, (_, index) => (
        <div className="discovery-placeholder" key={index} aria-hidden="true">
          <div />
          <span /><span /><span />
        </div>
      ))}
    </div>
  );
}

export function EventsPage() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [knownCategories, setKnownCategories] = useState(eventCategories);
  const [selection, setSelection] = useState<Event | null>(null);
  const discoveryHeading = useRef<HTMLHeadingElement>(null);
  const filters = useMemo(() => readFilters(params), [params]);
  const debouncedFilters = useDebouncedValue(filters, 275);
  const valid = !Object.keys(validateExtraFilters(filters)).length;
  const query = useMemo(() => Object.keys(validateExtraFilters(debouncedFilters)).length
    ? null
    : requestFilters(debouncedFilters), [debouncedFilters]);
  const queryKey = JSON.stringify(query);
  const load = useCallback(async (signal: AbortSignal) => ({
    key: queryKey,
    results: query ? await getEvents(query, signal) : [],
  }), [query, queryKey]);
  const events = useResource(load, 'Could not load events. Please try again.');
  const current = events.data?.key === queryKey ? events.data.results : null;
  const refreshing = events.status === 'loading' || filters !== debouncedFilters;
  const resultsReady = events.status === 'ready' && !refreshing && current !== null;
  const active = selection && (current?.find((event) => event.id === selection.id) ?? selection);
  const missingSelection = resultsReady && !current.some((event) => event.id === selection?.id);
  const hasFilters = filterKeys.some((key) => filters[key].trim());
  const categories = [...new Map(
    [...knownCategories, filters.category].filter(Boolean).map((item) => [item.toLowerCase(), item]),
  ).values()].sort((a, b) => a.localeCompare(b));

  useEffect(() => {
    const discovered = events.data?.results.map((event) => event.category) ?? [];
    if (discovered.length) {
      setKnownCategories((known) => discovered.every((item) => known.includes(item))
        ? known : [...new Set([...known, ...discovered])]);
    }
  }, [events.data]);

  useEffect(() => {
    if (location.hash === '#upcoming') {
      const heading = discoveryHeading.current;
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView?.({ block: 'start' });
    }
  }, [location.hash]);

  function changeFilters(patch: Partial<Filters>) {
    // BrowserRouter may defer rendering a URL change that is already committed to history.
    const next = new URLSearchParams(window.location.search);
    const previous = next.toString();
    for (const key of filterKeys) {
      const value = patch[key];
      if (value === undefined) continue;
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (next.toString() !== previous) setParams(next, { replace: true, preventScrollReset: true });
  }

  function openBooking(event: Event) {
    if (Date.parse(event.startsAt) > Date.now() && event.availableSeats > 0) setSelection(event);
  }

  return (
    <div className="discovery-page">
      <section className="discovery-hero" aria-labelledby="discovery-hero-title">
        <img src={courtyard} width={1680} height={528} alt="" fetchPriority="high" />
        <div className="discovery-hero-copy">
          <h1 id="discovery-hero-title">Good moments.<br /><span>Great memories.</span></h1>
          <p>Find live music, performances and local gatherings. Choose your event and book your tickets.</p>
          <a href="#upcoming" className="button button--primary">Explore events<ArrowDown size={18} aria-hidden="true" /></a>
        </div>
      </section>
      <section className="discovery-listing" aria-labelledby="upcoming">
        <header className="discovery-heading">
          <h2 id="upcoming" ref={discoveryHeading} tabIndex={-1}>Discover upcoming events</h2>
          <p aria-live="polite">
            {valid && resultsReady && (current.length + (current.length === 1 ? ' event' : ' events'))}
            {valid && refreshing && current?.length ? 'Updating results…' : null}
          </p>
        </header>
        <EventFilterControls filters={filters} categories={categories} onChange={changeFilters} />
        {valid && !current?.length && refreshing && <DiscoverySkeleton />}
        {valid && !refreshing && events.status === 'error' && (
          <div className="discovery-retry"><Problem>{events.error}</Problem>
            <Button tone="secondary" onClick={events.reload}>Try again</Button>
          </div>
        )}
        {valid && current && current.length > 0 && (
          <div className="discovery-grid" aria-busy={refreshing || undefined}>
            {current.map((event) => <EventCard key={event.id} event={event} search={location.search} onBook={openBooking} />)}
          </div>
        )}
        {valid && resultsReady && current.length === 0 && (
          <EmptyState title={hasFilters ? 'No events match your filters' : 'No upcoming events'}>
            {hasFilters ? <p>Try a different search or clear your filters.</p> : <p>Check back for new listings.</p>}
          </EmptyState>
        )}
      </section>
      {active && <EventBooking key={active.id} event={active} unavailable={missingSelection} updating={refreshing}
        onClose={() => setSelection(null)} onInventoryChanged={events.reload} />}
    </div>
  );
}
