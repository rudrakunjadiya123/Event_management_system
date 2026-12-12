import { api } from '../../lib/api';
import type { Event } from '../../types/domain';

export type EventInput = Pick<Event, 'eventCode' | 'name' | 'venue' | 'category' | 'startsAt' | 'ticketPrice'>;

export async function getAdminEvents(signal: AbortSignal) {
  const { data } = await api.get<{ events: Event[] }>('/events/admin', { signal });
  return data.events;
}

export async function createEvent(input: EventInput & { availableSeats: number }) {
  const { data } = await api.post<{ event: Event }>('/events', input);
  return data.event;
}

export async function updateEvent(id: string, input: EventInput) {
  const { data } = await api.put<{ event: Event }>('/events/' + id, input);
  return data.event;
}

export async function deleteEvent(id: string) {
  await api.delete('/events/' + id);
}

export async function addSeats(id: string, seats: number) {
  const { data } = await api.post<{ event: Event }>('/events/' + id + '/add-seats', { seats });
  return data.event;
}
