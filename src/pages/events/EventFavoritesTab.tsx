import { Heart } from 'lucide-react'
import { EventCard } from '../../components/EventCard.tsx'
import { ListHeader } from '../../components/ListHeader.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useConcertPlans } from '../../hooks/useConcertPlans.ts'
import { useEventFavorites } from '../../hooks/useEventFavorites.ts'

// Register «Favoriten» im Bereich Events: als Favorit gespeicherte Events aus der Datenbank, nach Datum sortiert

export function EventFavoritesTab() {
  const { events, error, toggle } = useEventFavorites()
  const plans = useConcertPlans()

  return (
    <>
      <ListHeader
        title="Deine Event-Favoriten"
        hint="Manuell über Suche gespeichert"
        icon={Heart}
        colorClass="text-favorite"
        boxClass="border-favorite/20 bg-favorite/10"
        count={events?.length}
      />

      {error && (
        <div className="mb-4">
          <ErrorBanner>{error}</ErrorBanner>
        </div>
      )}
      {!events && !error && <LoadingLine>Lade Favoriten…</LoadingLine>}
      {events?.length === 0 && (
        <EmptyState>Noch keine Favoriten. Speichere Events im Register «Veranstaltungen» mit dem Herz als Favorit.</EmptyState>
      )}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {events?.map((event) => (
          <li key={event.id}>
            <EventCard
              event={event}
              isCopy
              isFavorite
              onToggleFavorite={() => void toggle(event.id)}
              isPlanned={plans.isPlanned(event.id)}
              onPlan={plans.plans ? () => void plans.plan(event.id) : undefined}
            />
          </li>
        ))}
      </ul>
    </>
  )
}
