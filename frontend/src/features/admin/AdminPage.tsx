import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Badge, Button, EmptyState, PageHeader, Price, Problem, Skeleton } from '../../components/ui';
import { useResource } from '../../hooks/useResource';
import { useToast } from '../../store/toast';
import type { Event } from '../../types/domain';
import { formatDateTime } from '../../utils/format';
import { EventImage } from '../events/EventImage';
import { deleteEvent, getAdminEvents } from './api';
import { AddSeatsForm, EventForm } from './EventForm';
import './admin.css';

type EventAction = { kind: 'edit' | 'seats' | 'delete'; event: Event };
type Dialog = { kind: 'create' } | EventAction;

function EventTable({ events, onAction }: { events: Event[]; onAction: (dialog: EventAction) => void }) {
  return (
    <div className="admin-table-frame">
      <table className="admin-table" role="table">
        <caption className="sr-only">Events</caption>
        <thead role="rowgroup">
          <tr role="row">
            {['Event', 'Category', 'Schedule & venue', 'Price', 'Availability', 'Actions'].map((label) =>
              <th key={label} scope="col" role="columnheader">{label}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {events.map((event) => <tr key={event.id} role="row" aria-label={event.name}>
            <th scope="row" role="rowheader" className="admin-table-event">
              <div className="admin-event-name">
                <EventImage event={event} className="admin-thumbnail" alt="" width={56} height={48} />
                <div><strong>{event.name}</strong><span className="admin-event-code">{event.eventCode}</span></div>
              </div>
            </th>
            <td role="cell" className="admin-table-category"><Badge>{event.category}</Badge></td>
            <td role="cell" className="admin-table-schedule">
              <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
              <span>{event.venue}</span>
            </td>
            <td role="cell">
              <span className="admin-mobile-label" aria-hidden="true">Price</span>
              <Price value={event.ticketPrice} />
            </td>
            <td role="cell">
              <span className="admin-mobile-label" aria-hidden="true">Availability</span>
              {event.availableSeats === 0 ? <Badge tone="warning">Sold out</Badge>
                : <span className="admin-seat-count">{event.availableSeats.toLocaleString('en-IN')} available</span>}
            </td>
            <td role="cell" className="admin-table-actions">
              <div className="admin-event-actions">
                <Button tone="secondary" onClick={() => onAction({ kind: 'edit', event })}>Edit</Button>
                <Button tone="secondary" onClick={() => onAction({ kind: 'seats', event })}>Add seats</Button>
                <Button tone="quiet" className="admin-delete-action" onClick={() => onAction({ kind: 'delete', event })}>Delete</Button>
              </div>
            </td>
          </tr>)}
        </tbody>
      </table>
    </div>
  );
}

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
    <section className="interior-page admin-workspace">
      <PageHeader title="Manage events" description="Create listings, edit event details, and manage ticket inventory."
        actions={<Button onClick={() => setDialog({ kind: 'create' })}><Plus size={19} aria-hidden="true" />Create event</Button>} />
      {events.status === 'loading' && !events.data?.length && <Skeleton label="Loading managed events" />}
      {events.status === 'error' && <div className="admin-retry"><Problem>{events.error}</Problem>
        <Button tone="secondary" onClick={events.reload}>Try again</Button>
      </div>}
      {events.data?.length ? <EventTable events={events.data} onAction={setDialog} /> : events.status === 'ready' &&
        <EmptyState title="No events to manage"><p>Create an event to add it to the catalog.</p></EmptyState>}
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
