import { Minus, Plus, Ticket } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, Modal, Problem } from '../../components/ui';
import { useDeadline } from '../../hooks/useDeadline';
import { apiError, isConflict } from '../../lib/api';
import type { Event } from '../../types/domain';
import { formatDateTime, formatPrice, formatTickets, timesPrice } from '../../utils/format';
import { bookEvent } from './api';

export function BookingDialog({ event, onClose, onBooked, onConflict }: {
  event: Event;
  onClose: () => void;
  onBooked: (message: string) => void;
  onConflict: () => void;
}) {
  const [quantity, setQuantity] = useState('1');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const started = useDeadline(event.startsAt);
  const count = Number(quantity);
  const valid = !started && Number.isInteger(count) && count >= 1 && count <= event.availableSeats;

  async function book(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (pending || !valid || Date.parse(event.startsAt) <= Date.now()) return;
    setError('');
    setPending(true);
    try {
      const booking = await bookEvent(event.id, count);
      onBooked(formatTickets(booking.tickets) + ' booked for ' + event.name + '.');
    } catch (reason) {
      setError(apiError(reason, 'Could not book these tickets. Please try again.'));
      if (isConflict(reason)) onConflict();
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title="Book tickets" onClose={onClose} busy={pending}>
      <div className="dialog-event">
        <span className="dialog-event-icon"><Ticket size={23} aria-hidden="true" /></span>
        <div><strong>{event.name}</strong><div className="muted">{formatDateTime(event.startsAt)} · {event.venue}</div></div>
      </div>
      <form onSubmit={(formEvent) => void book(formEvent)} noValidate>
        <div className="quantity-row">
          <div>
            <label htmlFor="ticket-count">Tickets</label>
            <p className="muted" id="ticket-availability">
              {started ? 'This event has started.' : event.availableSeats + ' available · ' + formatPrice(event.ticketPrice) + ' each'}
            </p>
          </div>
          <div className="quantity">
            <Button tone="quiet" className="icon-button" aria-label="Remove a ticket"
              disabled={pending || !count || count <= 1} onClick={() => setQuantity(String(Math.max(1, count - 1)))}>
              <Minus size={17} aria-hidden="true" />
            </Button>
            <input id="ticket-count" type="number" inputMode="numeric" min={1} max={event.availableSeats} step={1} value={quantity}
              aria-invalid={!valid} aria-describedby="ticket-availability" onChange={(formEvent) => setQuantity(formEvent.target.value)}
              disabled={pending || started || event.availableSeats === 0} />
            <Button tone="quiet" className="icon-button" aria-label="Add a ticket"
              disabled={pending || started || count >= event.availableSeats} onClick={() => setQuantity(String(Math.floor(count) + 1))}>
              <Plus size={17} aria-hidden="true" />
            </Button>
          </div>
        </div>
        {!valid && count > event.availableSeats && event.availableSeats > 0 && <p className="field-error">Choose up to {event.availableSeats} tickets.</p>}
        <div className="price-row"><span>Total</span><strong aria-live="polite">{valid ? formatPrice(timesPrice(event.ticketPrice, count)) : '—'}</strong></div>
        {error && <Problem>{error}</Problem>}
        <div className="modal-actions">
          <Button tone="secondary" onClick={onClose} disabled={pending}>Back</Button>
          <Button type="submit" disabled={!valid} pending={pending}>Confirm booking</Button>
        </div>
      </form>
    </Modal>
  );
}
