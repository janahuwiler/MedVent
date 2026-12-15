import { Calendar, CalendarCheck, CalendarDays, Heart, Sparkles } from 'lucide-react'
import { AreaLayout } from '../../components/AreaLayout.tsx'
import { ConcertPlansContext, useLoadConcertPlans } from '../../hooks/useConcertPlans.ts'
import { EventFavoritesContext, useLoadEventFavorites } from '../../hooks/useEventFavorites.ts'
import { TourRadarContext, useLoadTourRadar } from './useTourRadar.ts'

// Bereich Events mit Registern
// Favoriten und geplante Konzerte lädt die Seite einmal für Zähler und Karten aller Register.
// Die Register stehen in App.tsx. Der Zähler am Tour-Radar zählt die Künstler mit kommenden Konzerten,
// darum lädt die Seite die Daten des Radars selbst (useTourRadar.ts).

export function EventsPage() {
  const favorites = useLoadEventFavorites()
  const radar = useLoadTourRadar()
  const plans = useLoadConcertPlans()

  return (
    <EventFavoritesContext value={favorites}>
      <ConcertPlansContext value={plans}>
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
            { path: 'planer', label: 'Konzert-Planer', icon: CalendarCheck, count: plans.plans?.length },
          ]}
        />
        </TourRadarContext>
      </ConcertPlansContext>
    </EventFavoritesContext>
  )
}
