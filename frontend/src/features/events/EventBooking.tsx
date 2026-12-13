import { useState } from 'react';
import { useToast } from '../../store/toast';
import type { Booking, Event } from '../../types/domain';
import { formatTickets } from '../../utils/format';
import { TicketDialog } from '../bookings/TicketDialog';
import { BookingDialog } from './BookingDialog';

export function EventBooking({ event, unavailable, updating, onClose, onInventoryChanged }: {
  event: Event;
  unavailable?: boolean;
  updating?: boolean;
  onClose: () => void;
  onInventoryChanged: () => void;
}) {
  const [ticket, setTicket] = useState<Booking | null>(null);
  const notify = useToast();

  function booked(booking: Booking) {
    setTicket(booking);
    onInventoryChanged();
    notify(formatTickets(booking.tickets) + ' booked for ' + booking.event.name + '.');
  }

  return ticket
    ? <TicketDialog booking={ticket} onClose={onClose} showBookingsLink />
    : <BookingDialog event={event} unavailable={unavailable} updating={updating} onClose={onClose} onBooked={booked} onConflict={onInventoryChanged} />;
}
