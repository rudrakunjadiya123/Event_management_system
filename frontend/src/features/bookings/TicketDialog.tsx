import { Ticket } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Button, Modal } from '../../components/ui';
import type { Booking } from '../../types/domain';
import { formatEventSchedule, formatPrice, formatTickets } from '../../utils/format';

export function TicketDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { event } = booking;
  const { date, time } = formatEventSchedule(event.startsAt);
  const cancelled = booking.status === 'CANCELLED';

  return (
    <Modal title="Your ticket" onClose={onClose}>
      <div className="ticket-paper">
        <div className="ticket-main">
          <div className="ticket-heading">
            <span className="ticket-brand"><Ticket size={17} aria-hidden="true" /> Afterlight</span>
            <span className={cancelled ? 'badge badge--muted' : 'badge badge--green'}>
              {cancelled ? 'Cancelled' : 'Confirmed'}
            </span>
          </div>
          <h3>{event.name}</h3>
          <dl className="ticket-details">
            <div><dt>Date</dt><dd><time dateTime={event.startsAt}>{date}</time></dd></div>
            <div><dt>Show time</dt><dd><time dateTime={event.startsAt}>{time}</time></dd></div>
            <div className="ticket-venue"><dt>Venue</dt><dd>{event.venue}</dd></div>
            <div><dt>Admission</dt><dd>{formatTickets(booking.tickets)}</dd></div>
            <div><dt>Booking total</dt><dd>{formatPrice(booking.totalPrice)}</dd></div>
          </dl>
        </div>
        <div className="ticket-stub">
          <dl className="ticket-reference">
            <dt>Booking reference</dt>
            <dd><code>{booking.id}</code></dd>
          </dl>
          {!cancelled && <QRCodeSVG className="ticket-qr" value={booking.id} size={132} level="M" marginSize={4}
            role="img" aria-label="Booking QR code" />}
        </div>
      </div>
      <div className="modal-actions">
        <Button onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}
