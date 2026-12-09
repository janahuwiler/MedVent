import { Calendar, CalendarDays, Heart, Sparkles } from 'lucide-react'
import { AreaLayout } from '../../components/AreaLayout.tsx'
import { EventFavoritesContext, useLoadEventFavorites } from '../../hooks/useEventFavorites.ts'
import { TourRadarContext, useLoadTourRadar } from './useTourRadar.ts'

// Bereich Events mit Registern
// Die Register stehen in App.tsx. Der Zähler am Tour-Radar zählt die Künstler mit kommenden Konzerten,
// darum lädt die Seite die Daten des Radars selbst (useTourRadar.ts).

export function EventsPage() {
  const favorites = useLoadEventFavorites()
  const radar = useLoadTourRadar()

  return (
    <EventFavoritesContext value={favorites}>
      <TourRadarContext value={radar}>
        <AreaLayout
          title="Konzerte & Veranstaltungen"
          subtitle="Ticketmaster Schweiz"
          icon={CalendarDays}
          colorClass="text-area-events"
          borderClass="border-area-events"
          tabs={[
            { path: '', label: 'Veranstaltungen', icon: Calendar },
            { path: 'favoriten', label: 'Favoriten', icon: Heart, count: favorites.events?.length },
            { path: 'tour-radar', label: 'Tour-Radar', icon: Sparkles, count: radar.onTour },
          ]}
        />
      </TourRadarContext>
    </EventFavoritesContext>
  )
}
