export interface User {
  id: string;
  name: string;
  email: string;
  role: 'USER' | 'ADMIN';
}

export interface Session {
  user: User;
  accessToken: string;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  description?: string | null;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
  imageUrl?: string | null;
}

export interface Booking {
  id: string;
  eventId: string;
  event: Event;
  tickets: number;
  totalPrice: string;
  bookedAt: string;
  status: 'CONFIRMED' | 'CANCELLED';
  cancelledAt: string | null;
}
