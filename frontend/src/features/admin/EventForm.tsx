import { isAxiosError } from 'axios';
import { ArrowRight, ImagePlus } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Badge, Button, Field, Input, Modal, Price, Problem, Select, Textarea } from '../../components/ui';
import { apiError } from '../../lib/api';
import type { Event } from '../../types/domain';
import { formatDateTime, toLocalDateTime } from '../../utils/format';
import { EventImage } from '../events/EventImage';
import { eventCategories } from '../events/categories';
import { addSeats, createEvent, updateEvent } from './api';
import './admin.css';

const priceFormat = /^\d{1,10}(\.\d{1,2})?$/;
const maxSeats = 1_000_000;
const maxDescriptionLength = 2000;
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageSize = 5 * 1024 * 1024;
const seatCount = new Intl.NumberFormat('en-IN');

interface FormValues {
  name: string;
  description: string;
  venue: string;
  category: string;
  start: string;
  ticketPrice: string;
  seats: string;
}

type EditorField = keyof FormValues | 'image';
type FieldErrors = Partial<Record<EditorField, string>>;
const fieldOrder: EditorField[] = ['name', 'category', 'description', 'venue', 'start', 'ticketPrice', 'seats', 'image'];
const serverFields = {
  name: 'name', category: 'category', description: 'description', venue: 'venue',
  startsAt: 'start', ticketPrice: 'ticketPrice', availableSeats: 'seats',
} satisfies Record<string, EditorField>;

function initialValues(event: Event | null): FormValues {
  return {
    name: event?.name ?? '', description: event?.description ?? '', venue: event?.venue ?? '',
    category: event?.category ?? '', start: event ? toLocalDateTime(event.startsAt) : '',
    ticketPrice: event?.ticketPrice ?? '', seats: '',
  };
}

function validateImage(image: File) {
  if (!imageTypes.includes(image.type)) return 'Choose a JPEG, PNG or WebP image.';
  if (image.size > maxImageSize) return 'Choose an image up to 5 MB.';
}

function validationMessages(reason: unknown): FieldErrors {
  if (!isAxiosError<{ error?: { code?: string; fields?: Record<string, string[]> } }>(reason)) return {};
  const issue = reason.response?.data.error;
  const errors: FieldErrors = {};
  for (const [apiField, field] of Object.entries(serverFields)) {
    const message = issue?.fields?.[apiField]?.[0];
    if (typeof message === 'string') errors[field] = message;
  }
  if (issue?.code === 'INVALID_IMAGE' || issue?.code === 'IMAGE_TOO_LARGE') {
    errors.image = apiError(reason, 'Choose a valid JPEG, PNG or WebP image up to 5 MB.');
  }
  return errors;
}

function focusFirstError(form: HTMLFormElement, errors: FieldErrors) {
  const key = fieldOrder.find((field) => errors[field]);
  const control = key && form.elements.namedItem(key);
  if (control instanceof HTMLElement) control.focus();
}

function RequiredLabel({ children }: { children: string }) {
  return <span className="admin-required-label">{children}<span aria-hidden="true" /></span>;
}

function EventPreview({ values, imageUrl }: { values: FormValues; imageUrl?: string | null }) {
  const heading = useId();
  const schedule = new Date(values.start);
  return (
    <aside className="admin-editor-preview" aria-labelledby={heading}>
      <h3 id={heading}>Listing preview</h3>
      <div className="admin-preview-card">
        {imageUrl?.startsWith('blob:')
          ? <img className="admin-preview-image" src={imageUrl} alt="" width={320} height={180} />
          : <EventImage className="admin-preview-image" event={{ category: values.category, imageUrl }} alt="" width={320} height={180} />}
        <div className="admin-preview-details">
          {values.category && <Badge tone="primary">{values.category}</Badge>}
          <strong>{values.name.trim() || 'Event name'}</strong>
          {!Number.isNaN(schedule.getTime()) && <time dateTime={schedule.toISOString()}>{formatDateTime(schedule.toISOString())}</time>}
          {values.venue.trim() && <span>{values.venue.trim()}</span>}
          {priceFormat.test(values.ticketPrice) && <Price value={values.ticketPrice} />}
        </div>
      </div>
    </aside>
  );
}

export function EventForm({ event, onClose, onSaved }: { event: Event | null; onClose: () => void; onSaved: (notice: string) => void }) {
  const formId = useId();
  const [initial] = useState(() => initialValues(event));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [image, setImage] = useState<File>();
  const [imagePreview, setImagePreview] = useState<string>();
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);
  const [discard, setDiscard] = useState(false);
  const submitting = useRef(false);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement>(null);
  const categories = event && !eventCategories.includes(event.category) ? [...eventCategories, event.category] : eventCategories;

  useEffect(() => {
    if (!image || validateImage(image) || typeof URL.createObjectURL !== 'function') {
      setImagePreview(undefined);
      return;
    }
    const url = URL.createObjectURL(image);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  useEffect(() => {
    if (discard) keepEditing.current?.focus();
    else if (returnFocus.current) {
      returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [discard]);

  function requestClose() {
    if (submitting.current) return;
    if (discard) {
      setDiscard(false);
      return;
    }
    const changed = Boolean(image) || Object.entries(values).some(([key, value]) => value !== initial[key as keyof FormValues]);
    if (!changed) {
      onClose();
      return;
    }
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDiscard(true);
  }

  function setValue(key: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function field(key: EditorField, hintId?: string) {
    const id = formId + '-' + key;
    const description = [hintId, errors[key] && id + '-error'].filter(Boolean).join(' ');
    return { id, name: key, 'aria-invalid': Boolean(errors[key]), 'aria-describedby': description || undefined };
  }

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (submitting.current || discard) return;
    const form = formEvent.currentTarget;
    const { name, description, venue, category, start, ticketPrice, seats } = values;
    const date = new Date(start);
    const availableSeats = Number(seats);
    const nextErrors: FieldErrors = {};
    if (!name.trim()) nextErrors.name = 'Enter the event name.';
    if (!category) nextErrors.category = 'Choose an event category.';
    if (description.trim().length > maxDescriptionLength) nextErrors.description = 'Use up to 2,000 characters.';
    if (!venue.trim()) nextErrors.venue = 'Enter the venue.';
    if (!start || Number.isNaN(date.getTime())) nextErrors.start = 'Enter the start date and time.';
    if (!priceFormat.test(ticketPrice)) nextErrors.ticketPrice = 'Enter a price with up to two decimal places.';
    if (!event && (!seats || !Number.isInteger(availableSeats) || availableSeats < 0 || availableSeats > maxSeats)) {
      nextErrors.seats = 'Enter a whole number from 0 to 1,000,000.';
    }
    if (image) {
      const imageError = validateImage(image);
      if (imageError) nextErrors.image = imageError;
    }
    setErrors(nextErrors);
    setProblem('');
    if (Object.keys(nextErrors).length > 0) {
      focusFirstError(form, nextErrors);
      return;
    }

    submitting.current = true;
    setPending(true);
    const input = {
      name: name.trim(), description: description.trim() || null, venue: venue.trim(), category,
      startsAt: event && start === initial.start ? event.startsAt : date.toISOString(), ticketPrice,
    };
    try {
      const saved = event ? await updateEvent(event.id, input, image) : await createEvent({ ...input, availableSeats }, image);
      onSaved(saved.name + (event ? ' updated.' : ' created.'));
    } catch (reason) {
      const serverErrors = validationMessages(reason);
      setErrors(serverErrors);
      if (!Object.keys(serverErrors).length) setProblem(apiError(reason, 'Could not save this event. Please try again.'));
      else requestAnimationFrame(() => focusFirstError(form, serverErrors));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const imageHintId = formId + '-image-hint';
  const priceCurrencyId = formId + '-price-currency';
  return (
    <Modal title={event ? 'Edit event' : 'Create event'} size="wide" className="admin-editor-dialog" busy={pending}
      onClose={requestClose} initialFocus='[name="name"]'>
      <form onSubmit={(formEvent) => void submit(formEvent)} noValidate hidden={discard}>
        <div className="admin-editor-grid">
          <div className="admin-form-groups">
            <fieldset className="admin-form-section" disabled={pending}>
              <legend>Basic details</legend>
              <Field label={<RequiredLabel>Event name</RequiredLabel>} controlId={field('name').id} error={errors.name}>
                <Input {...field('name')} maxLength={120} required value={values.name} placeholder="e.g. Jazz in the Courtyard"
                  onChange={(input) => setValue('name', input.target.value)} />
              </Field>
              <Field label={<RequiredLabel>Category</RequiredLabel>} controlId={field('category').id} error={errors.category}>
                <Select {...field('category')} required value={values.category} onChange={(input) => setValue('category', input.target.value)}>
                  <option value="" disabled>Choose a category</option>
                  {categories.map((category) => <option key={category}>{category}</option>)}
                </Select>
              </Field>
              {event && <Field label="Event code" controlId={formId + '-code'}>
                <Input id={formId + '-code'} className="admin-code-input" readOnly value={event.eventCode} />
              </Field>}
              <Field label="Description (optional)" controlId={field('description').id} error={errors.description} className="admin-field-wide">
                <Textarea {...field('description')} rows={3} maxLength={maxDescriptionLength} value={values.description}
                  placeholder="What should guests know before they book?" onChange={(input) => setValue('description', input.target.value)} />
              </Field>
            </fieldset>
            <fieldset className="admin-form-section" disabled={pending}>
              <legend>Schedule &amp; venue</legend>
              <Field label={<RequiredLabel>Start date and time</RequiredLabel>} controlId={field('start').id} error={errors.start}>
                <Input {...field('start')} type="datetime-local" required value={values.start} onChange={(input) => setValue('start', input.target.value)} />
              </Field>
              <Field label={<RequiredLabel>Venue</RequiredLabel>} controlId={field('venue').id} error={errors.venue}>
                <Input {...field('venue')} maxLength={120} required value={values.venue} placeholder="e.g. The Glasshouse, Bengaluru"
                  onChange={(input) => setValue('venue', input.target.value)} />
              </Field>
            </fieldset>
            <fieldset className="admin-form-section" disabled={pending}>
              <legend>Ticketing</legend>
              <Field label={<RequiredLabel>Ticket price</RequiredLabel>} controlId={field('ticketPrice').id} error={errors.ticketPrice}>
                <div className="admin-price-input"><span aria-hidden="true">₹</span>
                  <Input {...field('ticketPrice', priceCurrencyId)} type="number" min={0} step="0.01" required value={values.ticketPrice}
                    onChange={(input) => setValue('ticketPrice', input.target.value)} />
                </div>
                <span id={priceCurrencyId} className="sr-only">Amount in Indian rupees</span>
              </Field>
              {!event && <Field label={<RequiredLabel>Available seats</RequiredLabel>} controlId={field('seats').id} error={errors.seats}>
                <Input {...field('seats')} type="number" min={0} max={maxSeats} step={1} required value={values.seats}
                  onChange={(input) => setValue('seats', input.target.value)} />
              </Field>}
            </fieldset>
            <fieldset className="admin-form-section admin-media-group" disabled={pending}>
              <legend>Media</legend>
              <Field label="Event image (optional)" controlId={field('image').id} error={errors.image} className="admin-field-wide">
                <div className="admin-upload">
                  <ImagePlus size={19} aria-hidden="true" />
                  <div>
                    <Input {...field('image', imageHintId)} type="file" accept={imageTypes.join(',')} onChange={(input) => {
                      const selected = input.target.files?.[0];
                      setImage(selected);
                      setErrors((current) => ({ ...current, image: selected ? validateImage(selected) : undefined }));
                    }} />
                    <small id={imageHintId}>JPEG, PNG or WebP up to 5 MB.</small>
                  </div>
                </div>
              </Field>
            </fieldset>
          </div>
          <EventPreview values={values} imageUrl={imagePreview ?? event?.imageUrl} />
        </div>
        {problem && <Problem>{problem}</Problem>}
        <div className="modal-actions admin-editor-footer">
          <Button tone="secondary" disabled={pending} onClick={requestClose}>Cancel</Button>
          <Button type="submit" pending={pending}>Save event</Button>
        </div>
      </form>
      {discard && <section className="admin-discard" aria-labelledby={formId + '-discard'}>
        <h3 id={formId + '-discard'}>Discard unsaved changes?</h3>
        <p>Closing this form will clear the changes you made.</p>
        <div className="modal-actions">
          <Button ref={keepEditing} tone="secondary" onClick={() => setDiscard(false)}>Keep editing</Button>
          <Button tone="danger" onClick={onClose}>Discard changes</Button>
        </div>
      </section>}
    </Modal>
  );
}

export function AddSeatsForm({ event, onClose, onSaved }: { event: Event; onClose: () => void; onSaved: (notice: string) => void }) {
  const inputId = useId();
  const submitting = useRef(false);
  const [value, setValue] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);
  const limit = maxSeats - event.availableSeats;
  const seats = Number(value);
  const valid = Number.isInteger(seats) && seats >= 1 && seats <= limit;

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (submitting.current) return;
    setProblem('');
    if (!valid) {
      setFieldError(limit > 0 ? 'Enter a whole number from 1 to ' + seatCount.format(limit) + '.' : 'This event has reached the seat limit.');
      formEvent.currentTarget.querySelector('input')?.focus();
      return;
    }
    setFieldError('');
    submitting.current = true;
    setPending(true);
    try {
      await addSeats(event.id, seats);
      onSaved(seats + (seats === 1 ? ' seat added to ' : ' seats added to ') + event.name + '.');
    } catch (reason) {
      setProblem(apiError(reason, 'Could not add seats. Please try again.'));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <Modal title="Add seats" description={event.name} busy={pending} onClose={onClose} initialFocus='[name="seats"]'>
      <form className="admin-seat-form" onSubmit={(formEvent) => void submit(formEvent)} noValidate>
        <Field label="Seats to add" controlId={inputId} error={fieldError}>
          <Input id={inputId} name="seats" type="number" min={1} max={Math.max(1, limit)} step={1} required value={value} disabled={pending}
            aria-invalid={Boolean(fieldError)} aria-describedby={fieldError ? inputId + '-error' : undefined} onChange={(input) => {
              setValue(input.target.value);
              setFieldError('');
            }} />
        </Field>
        <div className="admin-seat-preview" role="status" aria-label="Availability preview">
          <div><span>Current availability</span><strong>{seatCount.format(event.availableSeats)}</strong></div>
          <ArrowRight size={18} aria-hidden="true" />
          <div><span>After addition</span><strong>{valid ? seatCount.format(event.availableSeats + seats) : '—'}</strong></div>
        </div>
        {problem && <Problem>{problem}</Problem>}
        <div className="modal-actions">
          <Button tone="secondary" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" pending={pending}>Add seats</Button>
        </div>
      </form>
    </Modal>
  );
}
