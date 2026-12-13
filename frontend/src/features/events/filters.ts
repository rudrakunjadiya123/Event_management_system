import type { Filters } from './api';

export const filterKeys = ['name', 'category', 'venue', 'startsFrom', 'startsTo', 'minPrice', 'maxPrice'] as const;
export const extraFilterKeys = ['venue', 'startsFrom', 'startsTo', 'minPrice', 'maxPrice'] as const;
export type FilterKey = typeof filterKeys[number];
export type ExtraFilters = Pick<Filters, typeof extraFilterKeys[number]>;

const priceFormat = /^\d{1,10}(\.\d{1,2})?$/;
const dateFormat = /^\d{4}-\d{2}-\d{2}$/;

export const emptyExtraFilters: ExtraFilters = { venue: '', startsFrom: '', startsTo: '', minPrice: '', maxPrice: '' };

export const filterLabels: Record<FilterKey, string> = {
  name: 'Search', category: 'Category', venue: 'Venue', startsFrom: 'From date',
  startsTo: 'To date', minPrice: 'Minimum price', maxPrice: 'Maximum price',
};

export function readFilters(params: URLSearchParams): Filters {
  return {
    name: params.get('name') ?? '',
    category: params.get('category') ?? '',
    venue: params.get('venue') ?? '',
    startsFrom: params.get('startsFrom') ?? '',
    startsTo: params.get('startsTo') ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
  };
}

function isCalendarDate(value: string) {
  if (!dateFormat.test(value)) return false;
  const utc = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(utc.getTime()) && utc.toISOString().slice(0, 10) === value;
}

export function validateExtraFilters({ startsFrom, startsTo, minPrice, maxPrice }: ExtraFilters) {
  const errors: Partial<ExtraFilters> = {};
  if (startsFrom && !isCalendarDate(startsFrom)) errors.startsFrom = 'Enter a valid date.';
  if (startsTo && !isCalendarDate(startsTo)) errors.startsTo = 'Enter a valid date.';
  if (startsFrom && startsTo && startsFrom > startsTo && !errors.startsFrom && !errors.startsTo) {
    errors.startsTo = 'Choose a date on or after the start date.';
  }
  if (minPrice && !priceFormat.test(minPrice)) errors.minPrice = 'Enter a price with up to two decimal places.';
  if (maxPrice && !priceFormat.test(maxPrice)) errors.maxPrice = 'Enter a price with up to two decimal places.';
  if (minPrice && maxPrice && !errors.minPrice && !errors.maxPrice && Number(minPrice) > Number(maxPrice)) {
    errors.maxPrice = 'Enter a price at or above the minimum.';
  }
  return errors;
}

export function requestFilters(filters: Filters): Partial<Filters> {
  const query: Partial<Filters> = {};
  for (const key of filterKeys) {
    const value = filters[key].trim();
    if (!value) continue;
    if (key === 'startsFrom') query.startsFrom = new Date(value + 'T00:00:00.000').toISOString();
    else if (key === 'startsTo') query.startsTo = new Date(value + 'T23:59:59.999').toISOString();
    else query[key] = value;
  }
  return query;
}
