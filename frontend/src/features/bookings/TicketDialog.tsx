import { Check, Copy, Sparkles, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Modal, Price } from '../../components/ui';
import type { Booking } from '../../types/domain';
import { formatEventSchedule, formatTickets } from '../../utils/format';
import './bookings.css';

export function TicketDialog({ booking, onClose, showBookingsLink = false }: {
  booking: Booking; onClose: () => void; showBookingsLink?: boolean;
}) {
  const { event } = booking;
  const { date, time } = formatEventSchedule(event.startsAt);
  const cancelled = booking.status === 'CANCELLED';
  const [copyMessage, setCopyMessage] = useState('');

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(booking.id);
      setCopyMessage('Reference copied.');
    } catch {
      setCopyMessage('Copy unavailable. Select the reference to copy it manually.');
    }
  }

  return (
    <Modal title="Your ticket" className="ticket-modal" onClose={onClose}
      description={showBookingsLink ? 'Booking confirmed. Your ticket is saved in My Bookings.' : undefined}>
      <div className="ticket-paper">
        <div className="ticket-main">
          <div className="ticket-heading">
            <span className="ticket-brand"><Sparkles size={17} aria-hidden="true" /> Afterlight</span>
            <Badge tone={cancelled ? 'neutral' : 'success'}>
              {cancelled ? <X size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
              {cancelled ? 'Cancelled' : 'Confirmed'}
            </Badge>
          </div>
          <h3>{event.name}</h3>
          <dl className="ticket-details">
            <div><dt>Date</dt><dd><time dateTime={event.startsAt}>{date}</time></dd></div>
            <div><dt>Show time</dt><dd><time dateTime={event.startsAt}>{time}</time></dd></div>
            <div className="ticket-venue"><dt>Venue</dt><dd>{event.venue}</dd></div>
            <div><dt>Admission</dt><dd>{formatTickets(booking.tickets)}</dd></div>
            <div><dt>Booking total</dt><dd><Price value={booking.totalPrice} /></dd></div>
          </dl>
        </div>
        <div className="ticket-stub">
          <div className="ticket-reference">
            <dl><dt>Booking reference</dt><dd><code>{booking.id}</code></dd></dl>
            <Button tone="quiet" onClick={() => void copyReference()}><Copy size={16} aria-hidden="true" />Copy reference</Button>
            <p role="status">{copyMessage}</p>
          </div>
          {!cancelled && <QRCodeSVG className="ticket-qr" value={booking.id} size={132} level="M" marginSize={4}
            role="img" aria-label="Booking QR code" />}
        </div>
        {cancelled && <p className="ticket-cancelled">This ticket is invalid for admission.</p>}
      </div>
      <div className="modal-actions">
        {showBookingsLink && <Link className="button button--secondary" to="/bookings">My Bookings</Link>}
        <Button onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}
