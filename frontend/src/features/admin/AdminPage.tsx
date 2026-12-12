import { CalendarDays, Plus } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Button, EmptyState, Problem, Skeleton } from '../../components/ui';
import { useResource } from '../../hooks/useResource';
import { useToast } from '../../store/toast';
import type { Event } from '../../types/domain';
import { formatDateTime, formatPrice } from '../../utils/format';
import { deleteEvent, getAdminEvents } from './api';
import { AddSeatsForm, EventForm } from './EventForm';

type Dialog = { kind: 'create' } | { kind: 'edit' | 'seats' | 'delete'; event: Event };

export function AdminPage() {
  const events = useResource(getAdminEvents, 'Could not load event management. Please try again.');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const notify = useToast();

  function dismiss() { setDialog(null); }

  function saved(notice: string) {
    dismiss();
    events.reload();
    notify(notice);
  }

  return (
    <section className="interior-page">
      <header className="page-heading page-heading--with-action">
        <div><h1>Manage events</h1><p>Create listings, edit details, and manage seat availability.</p></div>
        <Button onClick={() => setDialog({ kind: 'create' })}><Plus size={19} aria-hidden="true" />Create event</Button>
      </header>
      {events.status === 'loading' && <Skeleton label="Loading managed events" />}
      {events.status === 'error' && <div className="retry-block"><Problem>{events.error}</Problem>
        <Button tone="secondary" onClick={events.reload}>Try again</Button>
      </div>}
      {events.status === 'ready' && (events.data?.length ? <div className="list-grid">
        {events.data.map((event) => <article className="admin-row" key={event.id} aria-label={event.name}>
          <div>
            <div className="admin-kicker"><span className="category-label">{event.category}</span><span>{event.eventCode}</span></div>
            <h2>{event.name}</h2>
            <p className="event-detail"><CalendarDays size={16} aria-hidden="true" /><time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time><span>· {event.venue}</span></p>
            <p className="admin-inventory">{event.availableSeats} available · {formatPrice(event.ticketPrice)}</p>
          </div>
          <div className="admin-actions">
            <Button tone="secondary" onClick={() => setDialog({ kind: 'edit', event })}>Edit</Button>
            <Button tone="secondary" onClick={() => setDialog({ kind: 'seats', event })}>Add seats</Button>
            <Button tone="quiet" className="text-danger" onClick={() => setDialog({ kind: 'delete', event })}>Delete</Button>
          </div>
        </article>)}
      </div> : <EmptyState title="No events to manage"><p>Create an event to publish it in discovery.</p></EmptyState>)}
      {dialog?.kind === 'create' && <EventForm event={null} onClose={dismiss} onSaved={saved} />}
      {dialog?.kind === 'edit' && <EventForm event={dialog.event} onClose={dismiss} onSaved={saved} />}
      {dialog?.kind === 'seats' && <AddSeatsForm event={dialog.event} onClose={dismiss} onSaved={saved} />}
      {dialog?.kind === 'delete' && <ConfirmDialog title="Delete event?" submitLabel="Delete event" onClose={dismiss}
        fallbackError="Could not delete this event. Please try again." onConfirm={async () => {
          await deleteEvent(dialog.event.id);
          events.reload();
          notify(dialog.event.name + ' deleted.');
        }}>
        <p><strong>{dialog.event.name}</strong> will be removed from discovery and the admin list.</p>
      </ConfirmDialog>}
    </section>
  );
}
