import { BookmarkPlus, Clapperboard, Heart, Search, Ticket } from 'lucide-react'
import { AreaLayout } from '../../components/AreaLayout.tsx'

// Bereich Filme & Serien mit Registern
// Die Register stehen in App.tsx

export function MoviesPage() {
  return (
    <AreaLayout
      title="Filme & Serien"
      subtitle="TMDB · Familien-Planer"
      icon={Clapperboard}
      colorClass="text-area-movies"
      borderClass="border-area-movies"
      tabs={[
        { path: '', label: 'Suche', icon: Search },
        { path: 'favoriten', label: 'Favoriten', icon: Heart },
        { path: 'watchlist', label: 'Watchlist', icon: BookmarkPlus },
        { path: 'kino', label: 'Kino-Planer', icon: Ticket },
      ]}
    />
  )
}
