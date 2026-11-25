import { Heart } from 'lucide-react'
import { EventCard } from '../../components/EventCard.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useEventFavorites } from '../../hooks/useEventFavorites.ts'

// Register «Favoriten» im Bereich Events: gemerkte Events aus der Datenbank, nach Datum sortiert

export function EventFavoritesTab() {
  const { events, error, toggle } = useEventFavorites()

  return (
    <>
      <div className="mb-4 flex items-center justify-between rounded-xl border border-favorite/20 bg-favorite/10 px-4 py-3">
        <div className="flex items-center gap-3">
          <Heart size={15} aria-hidden="true" className="text-favorite" />
          <div>
            <h2 className="text-sm font-semibold">Gemeinsame Event-Favoriten</h2>
            <p className="text-xs text-muted-foreground">Manuell über Suche gespeichert</p>
          </div>
        </div>
        {events && <span className="text-xs font-medium text-favorite">{events.length} gespeichert</span>}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner>{error}</ErrorBanner>
        </div>
      )}
      {!events && !error && <LoadingLine>Lade Favoriten…</LoadingLine>}
      {events?.length === 0 && (
        <EmptyState>Noch keine Favoriten. Merke dir Events im Register «Veranstaltungen» mit dem Herz.</EmptyState>
      )}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {events?.map((event) => (
          <li key={event.id}>
            <EventCard event={event} isCopy isFavorite onToggleFavorite={() => void toggle(event.id)} />
          </li>
        ))}
      </ul>
    </>
  )
}
