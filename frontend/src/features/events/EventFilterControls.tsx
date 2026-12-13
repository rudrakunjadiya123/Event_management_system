import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Button, Field, Input, Modal, Problem, Select } from '../../components/ui';
import type { Filters } from './api';
import { emptyExtraFilters, extraFilterKeys, filterKeys, filterLabels, validateExtraFilters, type ExtraFilters } from './filters';

const mobileQuery = '(max-width: 719px)';

function useCompactFilters() {
  const [compact, setCompact] = useState(() => window.matchMedia?.(mobileQuery).matches ?? false);

  useEffect(() => {
    const query = window.matchMedia?.(mobileQuery);
    if (!query) return;
    const update = () => setCompact(query.matches);
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, []);

  return compact;
}

function ExtraFilterFields({ filters, errors, onChange }: {
  filters: ExtraFilters;
  errors: Partial<ExtraFilters>;
  onChange: (key: keyof ExtraFilters, value: string) => void;
}) {
  const fieldPrefix = useId();

  return (
    <div className="discovery-extra-fields">
      {extraFilterKeys.map((key) => {
        const id = fieldPrefix + '-' + key;
        const number = key === 'minPrice' || key === 'maxPrice';
        return (
          <Field key={key} label={filterLabels[key]} controlId={id} error={errors[key]}>
            <Input id={id} type={key === 'venue' ? 'search' : number ? 'number' : 'date'}
              min={number ? '0' : undefined} step={number ? '0.01' : undefined} maxLength={key === 'venue' ? 120 : undefined}
              value={filters[key]} placeholder={key === 'venue' ? 'Any venue' : undefined}
              aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? id + '-error' : undefined}
              onChange={(change) => onChange(key, change.currentTarget.value)} />
          </Field>
        );
      })}
    </div>
  );
}

function FilterSheet({ filters, onApply, onClose }: { filters: ExtraFilters; onApply: (value: ExtraFilters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<ExtraFilters>(() => ({
    venue: filters.venue, startsFrom: filters.startsFrom, startsTo: filters.startsTo,
    minPrice: filters.minPrice, maxPrice: filters.maxPrice,
  }));
  const errors = validateExtraFilters(draft);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Object.keys(errors).length) {
      event.currentTarget.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    onApply(draft);
  }

  return (
    <Modal title="Filter events" onClose={onClose} className="event-filter-sheet">
      <form onSubmit={apply} noValidate>
        <ExtraFilterFields filters={draft} errors={errors} onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))} />
        <div className="modal-actions">
          <Button tone="secondary" onClick={() => setDraft(emptyExtraFilters)}>Reset filters</Button>
          <Button type="submit">Apply filters</Button>
        </div>
      </form>
    </Modal>
  );
}

export function EventFilterControls({ filters, categories, onChange }: {
  filters: Filters;
  categories: string[];
  onChange: (patch: Partial<Filters>) => void;
}) {
  const compact = useCompactFilters();
  const [sheetOpen, setSheetOpen] = useState(false);
  const errors = validateExtraFilters(filters);
  const active = filterKeys.filter((key) => filters[key].trim());
  const advancedCount = extraFilterKeys.filter((key) => filters[key].trim()).length;

  useEffect(() => {
    if (!compact) setSheetOpen(false);
  }, [compact]);

  return (
    <>
      <div className="discovery-filters" role="search" aria-label="Filter events">
        <div className="discovery-primary-filters">
          <div className="discovery-search">
            <Search size={20} aria-hidden="true" />
            <label className="sr-only" htmlFor="event-search">Search events</label>
            <Input id="event-search" type="search" placeholder="Search events by name" maxLength={120}
              value={filters.name} onChange={(change) => onChange({ name: change.currentTarget.value })} />
          </div>
          <div>
            <label className="sr-only" htmlFor="event-category">Category</label>
            <Select id="event-category" value={filters.category} onChange={(change) => onChange({ category: change.currentTarget.value })}>
              <option value="">All categories</option>
              {categories.map((item) => <option value={item} key={item}>{item}</option>)}
            </Select>
          </div>
          {compact && (
            <Button className="discovery-filter-toggle" tone="secondary" aria-haspopup="dialog" onClick={() => setSheetOpen(true)}>
              <SlidersHorizontal size={18} aria-hidden="true" /> Filters
              {advancedCount > 0 && <span className="discovery-filter-count">{advancedCount}<span className="sr-only"> active</span></span>}
            </Button>
          )}
        </div>
        {!compact && <ExtraFilterFields filters={filters} errors={errors} onChange={(key, value) => onChange({ [key]: value })} />}
        {compact && Object.keys(errors).length > 0 && <Problem>Correct the date or price filters to view results.</Problem>}
      </div>
      {active.length > 0 && (
        <div className="discovery-applied">
          <ul aria-label="Active filters">
            {active.map((key) => (
              <li key={key}>
                <Button className="discovery-filter-chip" tone="quiet" aria-label={'Remove ' + filterLabels[key].toLowerCase() + ' filter'}
                  onClick={() => onChange({ [key]: '' })}>
                  <span>{filterLabels[key]}: {filters[key]}</span><X size={14} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <Button className="discovery-clear" tone="quiet" onClick={() => onChange({ ...emptyExtraFilters, name: '', category: '' })}>Clear filters</Button>
        </div>
      )}
      {compact && sheetOpen && (
        <FilterSheet filters={filters} onClose={() => setSheetOpen(false)} onApply={(value) => {
          onChange(value);
          setSheetOpen(false);
        }} />
      )}
    </>
  );
}
