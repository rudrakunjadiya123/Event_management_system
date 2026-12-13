import { useId, useState, type FormEvent } from 'react';
import { Button, Field, Modal, Problem } from '../../components/ui';
import { apiError } from '../../lib/api';
import type { Event } from '../../types/domain';
import { toLocalDateTime } from '../../utils/format';
import { eventCategories } from '../events/categories';
import { addSeats, createEvent, updateEvent } from './api';

const priceFormat = /^\d{1,10}(\.\d{1,2})?$/;
const maxSeats = 1_000_000;
const maxDescriptionLength = 2000;
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageSize = 5 * 1024 * 1024;

interface FormValues {
  name: string;
  description: string;
  venue: string;
  category: string;
  start: string;
  ticketPrice: string;
  seats: string;
}

export function EventForm({ event, onClose, onSaved }: { event: Event | null; onClose: () => void; onSaved: (notice: string) => void }) {
  const initialStart = event ? toLocalDateTime(event.startsAt) : '';
  const categoryId = useId();
  const descriptionId = useId();
  const imageId = useId();
  const categories = event && !eventCategories.includes(event.category) ? [...eventCategories, event.category] : eventCategories;
  const [values, setValues] = useState<FormValues>({
    name: event?.name ?? '',
    description: event?.description ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? '',
    start: initialStart,
    ticketPrice: event?.ticketPrice ?? '',
    seats: '',
  });
  const [errors, setErrors] = useState<Partial<FormValues & { image: string }>>({});
  const [image, setImage] = useState<File>();
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);

  const setValue = (key: keyof FormValues, value: string) => setValues((current) => ({ ...current, [key]: value }));

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const { name, description, venue, category, start, ticketPrice, seats } = values;
    const date = new Date(start);
    const availableSeats = Number(seats);
    const nextErrors: typeof errors = {};
    if (!name.trim()) nextErrors.name = 'Enter the event name.';
    if (description.trim().length > maxDescriptionLength) nextErrors.description = 'Use up to 2,000 characters.';
    if (!venue.trim()) nextErrors.venue = 'Enter the venue.';
    if (!category) nextErrors.category = 'Choose an event category.';
    if (!start || Number.isNaN(date.getTime())) nextErrors.start = 'Enter the start date and time.';
    if (!priceFormat.test(ticketPrice)) nextErrors.ticketPrice = 'Enter a price with up to two decimal places.';
    if (!event && (!seats || !Number.isInteger(availableSeats) || availableSeats < 0 || availableSeats > maxSeats)) {
      nextErrors.seats = 'Enter a whole number from 0 to 1,000,000.';
    }
    if (image && !imageTypes.includes(image.type)) nextErrors.image = 'Choose a JPEG, PNG or WebP image.';
    if (image && image.size > maxImageSize) nextErrors.image = 'Choose an image up to 5 MB.';
    setErrors(nextErrors);
    setProblem('');
    if (Object.keys(nextErrors).length > 0) {
      formEvent.currentTarget.querySelector<HTMLElement>('[name=' + Object.keys(nextErrors)[0] + ']')?.focus();
      return;
    }

    setPending(true);
    const input = {
      name: name.trim(), description: description.trim() || null, venue: venue.trim(), category,
      startsAt: event && start === initialStart ? event.startsAt : date.toISOString(), ticketPrice,
    };
    try {
      const saved = event ? await updateEvent(event.id, input, image) : await createEvent({ ...input, availableSeats }, image);
      onSaved(saved.name + (event ? ' updated.' : ' created.'));
    } catch (reason) {
      setProblem(apiError(reason, 'Could not save this event. Please try again.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title={event ? 'Edit event' : 'Create event'} busy={pending} onClose={onClose}>
      <form onSubmit={(formEvent) => void submit(formEvent)} noValidate>
        <div className="event-form">
          {event && <Field label="Event code" className="full-field"><input readOnly value={event.eventCode} /></Field>}
          <Field label="Category" controlId={categoryId} error={errors.category} className="full-field">
            <select id={categoryId} name="category" required value={values.category} aria-invalid={Boolean(errors.category)}
              aria-describedby={errors.category ? categoryId + '-error' : undefined}
              onChange={(input) => setValue('category', input.target.value)}>
              <option value="" disabled>Choose a category</option>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </Field>
          <Field label="Event name" error={errors.name} className="full-field"><input name="name" maxLength={120} required value={values.name}
            aria-invalid={Boolean(errors.name)} onChange={(input) => setValue('name', input.target.value)} /></Field>
          <Field label="Venue" error={errors.venue} className="full-field"><input name="venue" maxLength={120} required value={values.venue}
            aria-invalid={Boolean(errors.venue)} onChange={(input) => setValue('venue', input.target.value)} /></Field>
          <Field label="Description (optional)" controlId={descriptionId} error={errors.description} className="full-field">
            <textarea id={descriptionId} name="description" rows={4} maxLength={maxDescriptionLength} value={values.description}
              aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? descriptionId + '-error' : undefined}
              onChange={(input) => setValue('description', input.target.value)} />
          </Field>
          <Field label="Event image (optional)" controlId={imageId} error={errors.image} className="full-field event-image-field">
            {event?.imageUrl && <img src={event.imageUrl} alt="" width={128} height={72} />}
            <input id={imageId} name="image" type="file" accept={imageTypes.join(',')} disabled={pending}
              aria-invalid={Boolean(errors.image)} aria-describedby={imageId + '-help' + (errors.image ? ' ' + imageId + '-error' : '')}
              onChange={(input) => {
                setImage(input.target.files?.[0]);
                setErrors((current) => ({ ...current, image: undefined }));
              }} />
            <small id={imageId + '-help'}>JPEG, PNG or WebP · Up to 5 MB</small>
          </Field>
          <Field label="Start date and time" error={errors.start} className="full-field"><input name="start" type="datetime-local" required value={values.start}
            aria-invalid={Boolean(errors.start)} onChange={(input) => setValue('start', input.target.value)} /></Field>
          <Field label="Ticket price" error={errors.ticketPrice}><input name="ticketPrice" type="number" min={0} step="0.01" required value={values.ticketPrice}
            aria-invalid={Boolean(errors.ticketPrice)} onChange={(input) => setValue('ticketPrice', input.target.value)} /></Field>
          {!event && <Field label="Available seats" error={errors.seats}><input name="seats" type="number" min={0} max={maxSeats} step={1} required value={values.seats}
            aria-invalid={Boolean(errors.seats)} onChange={(input) => setValue('seats', input.target.value)} /></Field>}
        </div>
        {problem && <Problem>{problem}</Problem>}
        <div className="modal-actions">
          <Button tone="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" pending={pending}>Save event</Button>
        </div>
      </form>
    </Modal>
  );
}

export function AddSeatsForm({ event, onClose, onSaved }: { event: Event; onClose: () => void; onSaved: (notice: string) => void }) {
  const [value, setValue] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const seats = Number(value);
    setProblem('');
    if (!Number.isInteger(seats) || seats < 1 || seats > maxSeats) {
      setFieldError('Enter a whole number from 1 to 1,000,000.');
      formEvent.currentTarget.querySelector('input')?.focus();
      return;
    }
    setFieldError('');
    setPending(true);
    try {
      await addSeats(event.id, seats);
      onSaved(seats + (seats === 1 ? ' seat added to ' : ' seats added to ') + event.name + '.');
    } catch (reason) {
      setProblem(apiError(reason, 'Could not add seats. Please try again.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title="Add seats" busy={pending} onClose={onClose}>
      <p className="dialog-explanation"><strong>{event.name}</strong> currently has {event.availableSeats} available.</p>
      <form onSubmit={(formEvent) => void submit(formEvent)} noValidate>
        <Field label="Seats to add" error={fieldError}>
          <input type="number" min={1} max={maxSeats} step={1} required value={value} aria-invalid={Boolean(fieldError)} onChange={(input) => setValue(input.target.value)} />
        </Field>
        {problem && <Problem>{problem}</Problem>}
        <div className="modal-actions">
          <Button tone="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" pending={pending}>Add seats</Button>
        </div>
      </form>
    </Modal>
  );
}
