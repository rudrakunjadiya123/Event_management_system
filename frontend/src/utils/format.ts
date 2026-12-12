const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const eventDay = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const eventTime = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

export function formatPrice(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return currency.format(BigInt(whole)).replace(/\.00$/, '.' + fraction.padEnd(2, '0'));
}

export function timesPrice(value: string, quantity: number) {
  const [whole, fraction = ''] = value.split('.');
  const total = (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))) * BigInt(quantity);
  return (total / 100n).toString() + '.' + (total % 100n).toString().padStart(2, '0');
}

export function formatEventSchedule(iso: string) {
  const start = new Date(iso);
  return { date: eventDay.format(start), time: eventTime.format(start) };
}

export function formatDateTime(iso: string) {
  const { date, time } = formatEventSchedule(iso);
  return date + ' · ' + time;
}

export function toLocalDateTime(iso: string) {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function formatTickets(quantity: number) {
  return quantity + (quantity === 1 ? ' ticket' : ' tickets');
}
