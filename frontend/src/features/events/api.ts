import { isAxiosError } from 'axios';
import { api } from '../../lib/api';
import type { Booking, Event } from '../../types/domain';

export interface Filters {
  name: string;
  venue: string;
  category: string;
  startsFrom: string;
  startsTo: string;
  minPrice: string;
  maxPrice: string;
}

export async function getEvents(filters: Partial<Filters>, signal: AbortSignal) {
  const path = Object.keys(filters).length ? '/events/search' : '/events';
  const { data } = await api.get<{ events: Event[] }>(path, { params: filters, signal });
  return data.events;
}

export async function bookEvent(id: string, tickets: number) {
  const { data } = await api.post<{ booking: Booking }>('/events/' + id + '/book', { tickets });
  return data.booking;
}

export async function getEvent(id: string, signal: AbortSignal) {
  try {
    const { data } = await api.get<{ event: Event }>('/events/' + encodeURIComponent(id), { signal });
    return data.event;
  } catch (error) {
    if (isAxiosError(error) && (error.response?.status === 400 || error.response?.status === 404)) return null;
    throw error;
  }
}
