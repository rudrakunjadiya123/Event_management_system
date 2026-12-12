import { api } from '../../lib/api';
import type { Booking } from '../../types/domain';

export async function getBookings(signal: AbortSignal) {
  const { data } = await api.get<{ bookings: Booking[] }>('/bookings/me', { signal });
  return data.bookings;
}

export async function cancelBooking(id: string) {
  const { data } = await api.post<{ booking: Booking }>('/bookings/' + id + '/cancel');
  return data.booking;
}
