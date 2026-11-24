import { Calendar, CalendarDays, Heart, Sparkles } from 'lucide-react'
import { AreaLayout } from '../../components/AreaLayout.tsx'

// Bereich Events mit Registern
// Die Register stehen in App.tsx

export function EventsPage() {
  return (
    <AreaLayout
      title="Konzerte & Veranstaltungen"
      subtitle="Ticketmaster Schweiz"
      icon={CalendarDays}
      colorClass="text-area-events"
      borderClass="border-area-events"
      tabs={[
        { path: '', label: 'Veranstaltungen', icon: Calendar },
        { path: 'favoriten', label: 'Favoriten', icon: Heart },
        { path: 'tour-radar', label: 'Tour-Radar', icon: Sparkles },
      ]}
    />
  )
}
