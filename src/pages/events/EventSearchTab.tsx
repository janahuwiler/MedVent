import { Search } from 'lucide-react'
import { useState } from 'react'
import type { TmEvent } from '../../../shared/media.ts'
import { EventCard } from '../../components/EventCard.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { useDebouncedValue } from '../../hooks/useDebouncedValue.ts'

// Register «Veranstaltungen» im Bereich Events
// Leeres Suchfeld: die nächsten Events in der Schweiz; sonst Suche nach Künstler, Ort oder Veranstaltung

/** Wartezeit nach dem letzten Tastendruck, bevor gesucht wird */
const SEARCH_DELAY_MS = 400

export function EventSearchTab() {
  const [input, setInput] = useState('')
  const query = useDebouncedValue(input.trim(), SEARCH_DELAY_MS)
  const state = useApi<{ results: TmEvent[] }>(
    query ? `/api/ticketmaster?q=${encodeURIComponent(query)}` : '/api/ticketmaster',
  )

  return (
    <>
      <label className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-muted px-3">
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

      {state.status === 'loading' && <LoadingLine>Lade Veranstaltungen von Ticketmaster…</LoadingLine>}
      {state.status === 'error' && <ErrorBanner>{state.error}</ErrorBanner>}

      {state.status === 'success' &&
        (state.data.results.length === 0 ? (
          <EmptyState>Keine Veranstaltungen gefunden.</EmptyState>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              {query
                ? `${state.data.results.length} Veranstaltungen für «${query}»`
                : `Die nächsten ${state.data.results.length} Veranstaltungen`}
            </p>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {state.data.results.map((event) => (
                <li key={event.id}>
                  <EventCard event={event} />
                </li>
              ))}
            </ul>
          </>
        ))}
    </>
  )
}
