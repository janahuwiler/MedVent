import { Heart } from 'lucide-react'
import { useState } from 'react'
import type { TmEvent } from '../../../shared/media.ts'
import { EventCard } from '../../components/EventCard.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { type EventFavorites, useEventFavorites } from '../../hooks/useEventFavorites.ts'

// Register «Favoriten» im Bereich Events: gemerkte Events, nach Datum sortiert
// Die Datenbank kennt nur die IDs, die Eventdaten kommen live von Ticketmaster

/** Höchstens so viele Events lädt der Endpunkt auf einmal */
const MAX_IDS = 100

function FavoriteList({ ids, toggle }: { ids: string[]; toggle: EventFavorites['toggle'] }) {
  // Beim Öffnen merken: Wird ein Favorit entfernt, verschwindet nur seine Karte, ohne neu zu laden
  const [openedIds] = useState(() => ids.slice(0, MAX_IDS))
  const state = useApi<{ results: TmEvent[] }>(
    openedIds.length > 0 ? `/api/ticketmaster?ids=${openedIds.map(encodeURIComponent).join(',')}` : null,
  )

  if (ids.length === 0) {
    return <EmptyState>Noch keine Favoriten. Merke dir Events im Register «Veranstaltungen» mit dem Herz.</EmptyState>
  }
  if (state.status === 'loading') return <LoadingLine>Lade Veranstaltungen von Ticketmaster…</LoadingLine>
  if (state.status === 'error') return <ErrorBanner>{state.error}</ErrorBanner>
  if (state.status !== 'success') return null

  const events = state.data.results.filter((event) => ids.includes(event.id))
  // Vergangene oder abgesagte Events liefert Ticketmaster nicht mehr
  const missing = openedIds.filter((id) => ids.includes(id) && !events.some((event) => event.id === id))

  return (
    <>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {events.map((event) => (
          <li key={event.id}>
            <EventCard event={event} isFavorite onToggleFavorite={() => toggle(event.id)} />
          </li>
        ))}
      </ul>

      {missing.length > 0 && (
        <p className="mt-6 text-sm text-muted-foreground">
          {missing.length === 1
            ? '1 gemerktes Event ist bei Ticketmaster nicht mehr verfügbar.'
            : `${missing.length} gemerkte Events sind bei Ticketmaster nicht mehr verfügbar.`}{' '}
          <button type="button" onClick={() => missing.forEach(toggle)} className="text-primary hover:underline">
            Entfernen
          </button>
        </p>
      )}
    </>
  )
}

export function EventFavoritesTab() {
  const { ids, error, toggle } = useEventFavorites()

  return (
    <>
      <div className="mb-4 flex items-center justify-between rounded-xl border border-favorite/20 bg-favorite/10 px-4 py-3">
        <h2 className="flex items-center gap-3 text-sm font-semibold">
          <Heart size={15} aria-hidden="true" className="text-favorite" />
          Gemeinsame Event-Favoriten
        </h2>
        {ids && <span className="text-xs font-medium text-favorite">{ids.length} gespeichert</span>}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner>{error}</ErrorBanner>
        </div>
      )}
      {!ids && !error && <LoadingLine>Lade Favoriten…</LoadingLine>}
      {ids && <FavoriteList ids={ids} toggle={toggle} />}
    </>
  )
}
