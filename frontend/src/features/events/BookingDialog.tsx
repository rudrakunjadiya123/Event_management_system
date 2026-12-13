import { Minus, Plus } from 'lucide-react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Button, IconButton, Modal, Price, Problem } from '../../components/ui';
import { useDeadline } from '../../hooks/useDeadline';
import { apiError, isConflict } from '../../lib/api';
import type { Booking, Event } from '../../types/domain';
import { formatPrice, timesPrice } from '../../utils/format';
import { bookEvent } from './api';
import { EventMetadata, seatLabel } from './EventCard';
import { EventImage } from './EventImage';

function QuantityStepper({ value, max, disabled, invalid, description, onChange }: {
  value: string; max: number; disabled: boolean; invalid: boolean; description: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const numeric = /^\d+$/.test(value) ? Number(value) : 0;

  return (
    <div className="booking-quantity">
      <label htmlFor={id}>Tickets</label>
      <div className="booking-stepper">
        <IconButton tone="quiet" aria-label="Remove a ticket" disabled={disabled || numeric <= 1}
          onClick={() => onChange(String(Math.min(max, numeric - 1)))}>
          <Minus size={18} aria-hidden="true" />
        </IconButton>
        <input id={id} type="number" inputMode="numeric" min={1} max={max} step={1} value={value}
          aria-invalid={invalid} aria-describedby={description} disabled={disabled}
          onChange={(event) => onChange(event.currentTarget.value)} />
        <IconButton tone="quiet" aria-label="Add a ticket" disabled={disabled || numeric >= max}
          onClick={() => onChange(String(numeric + 1))}>
          <Plus size={18} aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  );
}

export function BookingDialog({ event, unavailable, updating, onClose, onBooked, onConflict }: {
  event: Event;
  unavailable?: boolean;
  updating?: boolean;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
  onConflict: () => void;
}) {
  const [quantity, setQuantity] = useState('1');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const id = useId();
  const availabilityId = id + '-availability';
  const quantityErrorId = id + '-quantity';
  const started = useDeadline(event.startsAt);
  const unavailableMessage = unavailable ? 'This event is no longer available.'
    : started ? 'This event has started.'
    : event.availableSeats < 1 ? 'This event is sold out.'
    : '';
  const count = /^\d+$/.test(quantity) ? Number(quantity) : 0;
  const valid = !unavailableMessage && Number.isSafeInteger(count) && count >= 1 && count <= event.availableSeats;
  const invalid = !unavailableMessage && !valid;
  const quantityError = invalid ? 'Choose a whole number from 1 to ' + event.availableSeats + ' tickets.' : '';

  async function book(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (saving.current || updating || !valid || Date.parse(event.startsAt) <= Date.now()) return;
    saving.current = true;
    setError('');
    setPending(true);
    try {
      const booking = await bookEvent(event.id, count);
      onBooked(booking);
    } catch (reason) {
      setError(apiError(reason, 'Could not book these tickets. Please try again.'));
      if (isConflict(reason)) onConflict();
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <Modal title="Book tickets" onClose={onClose} busy={pending} className="event-booking-dialog">
      <div className="event-booking-overview">
        <EventImage event={event} className="event-booking-photo" />
        <div>
          <h3>{event.name}</h3>
          <EventMetadata event={event} />
        </div>
      </div>
      <form onSubmit={(event) => void book(event)} noValidate>
        <div className="event-quantity-panel">
          <QuantityStepper value={quantity} max={event.availableSeats} disabled={pending || Boolean(unavailableMessage)}
            invalid={invalid} description={invalid ? availabilityId + ' ' + quantityErrorId : availabilityId}
            onChange={setQuantity} />
          <p className="event-quantity-hint" id={availabilityId} aria-live="polite">
            {unavailableMessage || seatLabel(event.availableSeats) + ' · ' + formatPrice(event.ticketPrice) + ' each'}
          </p>
          {quantityError && <p id={quantityErrorId} className="field-error">{quantityError}</p>}
        </div>
        <div className="event-price-summary">
          <span>Total</span><span aria-live="polite">{valid ? <Price value={timesPrice(event.ticketPrice, count)} /> : '—'}</span>
        </div>
        {updating && <p className="event-quantity-hint" role="status">Checking availability…</p>}
        {error && <Problem>{error}</Problem>}
        <div className="modal-actions">
          <Button tone="secondary" onClick={onClose} disabled={pending}>Back</Button>
          <Button type="submit" disabled={!valid || updating} pending={pending}>Confirm booking</Button>
        </div>
      </form>
    </Modal>
  );
}
