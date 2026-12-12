import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { EventForm } from '../../src/features/admin/EventForm';
import { updateEvent } from '../../src/features/admin/api';

vi.mock('../../src/features/admin/api', () => ({ createEvent: vi.fn(), updateEvent: vi.fn(), addSeats: vi.fn() }));

test('lets the admin select replacement artwork when editing an event', async () => {
  const event = {
    id: 'event-1', eventCode: 'HALL-001', name: 'Evening Strings', venue: 'Marble Hall',
    category: 'Concert', startsAt: '2035-06-20T14:30:00.000Z', ticketPrice: '1200.25', availableSeats: 20,
  };
  vi.mocked(updateEvent).mockResolvedValue(event);
  const user = userEvent.setup();
  render(<EventForm event={event} onClose={vi.fn()} onSaved={vi.fn()} />);
  const artwork = new File(['a png test upload'], 'strings.png', { type: 'image/png' });

  await user.upload(screen.getByLabelText('Event image (optional)'), artwork);
  await user.click(screen.getByRole('button', { name: 'Save event' }));

  await waitFor(() => expect(updateEvent).toHaveBeenCalledWith(event.id,
    expect.objectContaining({ name: 'Evening Strings' }), artwork));
});
