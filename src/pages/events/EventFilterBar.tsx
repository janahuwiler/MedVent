import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { CATEGORIES, CITIES, countFilters, type EventFilters, type FilterParam, PERIODS } from './eventFilters.ts'

// Filterleiste der Veranstaltungen: Zeitraum, Stadt, Kategorie
// Auf dem Smartphone hinter dem Button «Filter», ab Tablet-Breite immer sichtbar

const FIELD_CLASS = 'w-full rounded-lg border border-border bg-muted px-3 py-2 text-sm sm:w-auto'

type SelectProps = {
  label: string
  /** Text für «kein Filter», z. B. "Ganze Schweiz" */
  allLabel: string
  value: string
  options: readonly { value: string; label: string }[]
  onChange: (value: string) => void
}

export function FilterSelect({ label, allLabel, value, options, onChange }: SelectProps) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={FIELD_CLASS}>
      <option value="">{allLabel}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

type EventFilterBarProps = {
  filters: EventFilters
  onChange: (name: FilterParam, value: string) => void
  onReset: () => void
}

export function EventFilterBar({ filters, onChange, onReset }: EventFilterBarProps) {
  const [open, setOpen] = useState(false)
  const count = countFilters(filters)

  return (
    <div className="mb-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="event-filters"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-sm sm:hidden"
      >
        <SlidersHorizontal size={14} aria-hidden="true" />
        {count > 0 ? `Filter (${count})` : 'Filter'}
      </button>

      <div
        id="event-filters"
        role="group"
        aria-label="Veranstaltungen filtern"
        className={`${open ? 'flex' : 'hidden'} mt-2 flex-col gap-2 sm:mt-0 sm:flex sm:flex-row sm:flex-wrap sm:items-center`}
      >
        <FilterSelect
          label="Zeitraum"
          allLabel="Alle Daten"
          value={filters.period}
          options={PERIODS}
          onChange={(value) => onChange('zeitraum', value)}
        />

        {filters.period === 'eigener' && (
          // defaultValue: Das Feld behält seinen Inhalt selbst, so stört die Adresse nicht beim Tippen
          <>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              von
              <input
                type="date"
                defaultValue={filters.from}
                onChange={(e) => onChange('von', e.target.value)}
                className={FIELD_CLASS}
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              bis
              <input
                type="date"
                defaultValue={filters.to}
                onChange={(e) => onChange('bis', e.target.value)}
                className={FIELD_CLASS}
              />
            </label>
          </>
        )}

        <FilterSelect
          label="Stadt"
          allLabel="Ganze Schweiz"
          value={filters.city}
          options={CITIES}
          onChange={(value) => onChange('stadt', value)}
        />
        <FilterSelect
          label="Kategorie"
          allLabel="Alle Kategorien"
          value={filters.category}
          options={CATEGORIES}
          onChange={(value) => onChange('kategorie', value)}
        />

        {count > 0 && (
          <button type="button" onClick={onReset} className="px-2 py-2 text-sm text-primary hover:underline">
            Filter zurücksetzen
          </button>
        )}
      </div>
    </div>
  )
}
