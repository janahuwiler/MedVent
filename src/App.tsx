import { Route, Routes } from 'react-router'
import { AppLayout } from './layout/AppLayout.tsx'
import { DashboardPage } from './pages/dashboard/DashboardPage.tsx'
import { ConcertPlannerTab } from './pages/events/ConcertPlannerTab.tsx'
import { EventFavoritesTab } from './pages/events/EventFavoritesTab.tsx'
import { EventSearchTab } from './pages/events/EventSearchTab.tsx'
import { EventsPage } from './pages/events/EventsPage.tsx'
import { TourRadarTab } from './pages/events/TourRadarTab.tsx'
import { MoviesPage } from './pages/movies/MoviesPage.tsx'
import { CinemaTab } from './pages/movies/CinemaTab.tsx'
import { MovieFavoritesTab } from './pages/movies/MovieListTabs.tsx'
import { WatchlistTab } from './pages/movies/WatchlistTab.tsx'
import { MovieSearchTab } from './pages/movies/MovieSearchTab.tsx'
import { MusicFavoritesTab } from './pages/music/MusicFavoritesTab.tsx'
import { MusicPage } from './pages/music/MusicPage.tsx'
import { MusicSearchTab } from './pages/music/MusicSearchTab.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'

// Alle Seiten der App mit ihrer Adresse
// Jede Seite wird im Grundlayout (Navigation) angezeigt

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="filme" element={<MoviesPage />}>
          <Route index element={<MovieSearchTab />} />
          <Route path="favoriten" element={<MovieFavoritesTab />} />
          <Route path="watchlist" element={<WatchlistTab />} />
          <Route path="kino" element={<CinemaTab />} />
        </Route>
        <Route path="musik" element={<MusicPage />}>
          <Route index element={<MusicSearchTab />} />
          <Route path="favoriten" element={<MusicFavoritesTab />} />
        </Route>
        <Route path="events" element={<EventsPage />}>
          <Route index element={<EventSearchTab />} />
          <Route path="favoriten" element={<EventFavoritesTab />} />
          <Route path="tour-radar" element={<TourRadarTab />} />
          <Route path="planer" element={<ConcertPlannerTab />} />
        </Route>
        <Route path="einstellungen" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
