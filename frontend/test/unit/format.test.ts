import { expect, it } from 'vitest';
import { formatPrice, timesPrice } from '../../src/utils/format';

it('keeps the exact paise and Indian grouping at the maximum supported scale', () => {
  const total = timesPrice('9999999999.99', 999_999);
  expect(total).toBe('9999989999990000.01');
  expect(formatPrice(total)).toBe('₹9,99,99,89,99,99,90,000.01');
});
