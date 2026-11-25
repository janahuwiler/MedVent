import { Calendar, CalendarDays, Heart, Sparkles } from 'lucide-react'
import { AreaLayout } from '../../components/AreaLayout.tsx'
import { EventFavoritesContext, useLoadEventFavorites } from '../../hooks/useEventFavorites.ts'

// Bereich Events mit Registern
// Die Register stehen in App.tsx

export function EventsPage() {
  const favorites = useLoadEventFavorites()

  return (
    <EventFavoritesContext value={favorites}>
      <AreaLayout
        title="Konzerte & Veranstaltungen"
        subtitle="Ticketmaster Schweiz"
        icon={CalendarDays}
        colorClass="text-area-events"
        borderClass="border-area-events"
        tabs={[
          { path: '', label: 'Veranstaltungen', icon: Calendar },
          { path: 'favoriten', label: 'Favoriten', icon: Heart, count: favorites.events?.length },
          { path: 'tour-radar', label: 'Tour-Radar', icon: Sparkles },
        ]}
      />
    </EventFavoritesContext>
  )
}
