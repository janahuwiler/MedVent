import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { TmEvent } from '../../../shared/media.ts'
import { EventCard } from '../../components/EventCard.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { useDebouncedValue } from '../../hooks/useDebouncedValue.ts'
import { useEventFavorites } from '../../hooks/useEventFavorites.ts'
import { EventFilterBar } from './EventFilterBar.tsx'
import { dateRange, eventsApiPath, FILTER_PARAMS, type FilterParam, readFilters } from './eventFilters.ts'

// Register «Veranstaltungen» im Bereich Events
// Ohne Angaben: die nächsten Events in der Schweiz; sonst gefiltert nach Suchbegriff, Zeitraum, Stadt
// und Kategorie. Suchbegriff und Filter stehen in der Adresse.

/** Wartezeit nach der letzten Eingabe, bevor gesucht wird */
const SEARCH_DELAY_MS = 400

export function EventSearchTab() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)

  const [input, setInput] = useState(params.get('q') ?? '')
  const query = useDebouncedValue(input.trim(), SEARCH_DELAY_MS)

  // Suchbegriff in die Adresse übernehmen; replace: nicht jede Eingabe wird ein Schritt im Verlauf
  useEffect(() => {
    if ((params.get('q') ?? '') === query) return
    const next = new URLSearchParams(params)
    if (query) next.set('q', query)
    else next.delete('q')
    setParams(next, { replace: true })
  }, [query, params, setParams])

  function changeFilter(name: FilterParam, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    if (name === 'zeitraum') {
      next.delete('von')
      next.delete('bis')
    }
    setParams(next, { replace: true })
  }

  function resetFilters() {
    const next = new URLSearchParams(params)
    for (const name of FILTER_PARAMS) next.delete(name)
    setParams(next, { replace: true })
  }

  const [today] = useState(() => new Date())
  const { from, to } = dateRange(filters, today)
  const invalidRange = Boolean(from && to && from > to)
  // Verzögert, damit beim Tippen eines Datums nicht jeder Zwischenstand abgefragt wird
  const path = useDebouncedValue(
    invalidRange ? null : eventsApiPath(input.trim(), filters, today),
    SEARCH_DELAY_MS,
  )
  const state = useApi<{ results: TmEvent[] }>(path)
  const favorites = useEventFavorites()

  return (
    <>
      <label className="mb-2 flex items-center gap-2 rounded-lg border border-border bg-muted px-3">
        <Search size={14} aria-hidden="true" className="text-muted-foreground" />
        <span className="sr-only">Künstler, Orte oder Veranstaltungen suchen</span>
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Suche Künstler, Orte oder Veranstaltungen…"
          maxLength={100}
          className="flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
        />
      </label>

      <EventFilterBar filters={filters} onChange={changeFilter} onReset={resetFilters} />

      {favorites.error && (
        <div className="mb-4">
          <ErrorBanner>{favorites.error}</ErrorBanner>
        </div>
      )}
      {invalidRange && <ErrorBanner>«von» muss vor oder gleich «bis» sein.</ErrorBanner>}
      {state.status === 'loading' && <LoadingLine>Lade Veranstaltungen von Ticketmaster…</LoadingLine>}
      {state.status === 'error' && <ErrorBanner>{state.error}</ErrorBanner>}

      {state.status === 'success' &&
        (state.data.results.length === 0 ? (
          <EmptyState>Keine Veranstaltungen gefunden.</EmptyState>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              {state.data.results.length === 1
                ? '1 Veranstaltung'
                : `Die nächsten ${state.data.results.length} Veranstaltungen`}
              {query && ` für «${query}»`}
            </p>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {state.data.results.map((event) => (
                <li key={event.id}>
                  <EventCard
                    event={event}
                    isFavorite={favorites.isFavorite(event.id)}
                    favoriteDisabled={!favorites.events}
                    onToggleFavorite={
                      favorites.events || !favorites.error ? () => void favorites.toggle(event.id) : undefined
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        ))}
    </>
  )
}
