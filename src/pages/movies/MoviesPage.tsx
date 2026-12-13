import { BookmarkPlus, Clapperboard, Heart, Search, Ticket } from 'lucide-react'
import { AreaLayout } from '../../components/AreaLayout.tsx'
import { AppointmentsContext, useLoadAppointments } from '../../hooks/useAppointments.ts'
import { TrackedMoviesContext, useLoadTrackedMovies } from '../../hooks/useTrackedMovies.ts'

// Bereich Filme & Serien mit Registern
// Die Register stehen in App.tsx

export function MoviesPage() {
  const tracked = useLoadTrackedMovies()
  const appointments = useLoadAppointments()

  return (
    <TrackedMoviesContext value={tracked}>
      <AppointmentsContext value={appointments}>
        <AreaLayout
          title="Filme & Serien"
          subtitle="TMDB · Planer für Familie & Freunde"
          icon={Clapperboard}
          colorClass="text-area-movies"
          borderClass="border-area-movies"
          error={tracked.error ?? appointments.error}
          tabs={[
            { path: '', label: 'Suche', icon: Search },
            { path: 'favoriten', label: 'Favoriten', icon: Heart, count: tracked.favorites?.length },
            { path: 'watchlist', label: 'Watchlist', icon: BookmarkPlus, count: tracked.watchlist?.length },
            { path: 'kino', label: 'Kino-Planer', icon: Ticket, count: appointments.appointments?.length },
          ]}
        />
      </AppointmentsContext>
    </TrackedMoviesContext>
  )
}
