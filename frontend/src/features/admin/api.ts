import { api } from '../../lib/api';
import type { Event } from '../../types/domain';

export type EventInput = Pick<Event, 'name' | 'description' | 'venue' | 'category' | 'startsAt' | 'ticketPrice'>;

export async function getAdminEvents(signal: AbortSignal) {
  const { data } = await api.get<{ events: Event[] }>('/events/admin', { signal });
  return data.events;
}

function eventBody(input: EventInput, image?: File) {
  if (!image) return input;
  const form = new FormData();
  form.append('event', JSON.stringify(input));
  form.append('image', image);
  return form;
}

export async function createEvent(input: EventInput & { availableSeats: number }, image?: File) {
  const { data } = await api.post<{ event: Event }>('/events', eventBody(input, image));
  return data.event;
}

export async function updateEvent(id: string, input: EventInput, image?: File) {
  const { data } = await api.put<{ event: Event }>('/events/' + id, eventBody(input, image));
  return data.event;
}

export async function deleteEvent(id: string) {
  await api.delete('/events/' + id);
}

export async function addSeats(id: string, seats: number) {
  const { data } = await api.post<{ event: Event }>('/events/' + id + '/add-seats', { seats });
  return data.event;
}
