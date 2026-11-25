import { Route, Routes } from 'react-router'
import { EmptyState } from './components/StatusMessage.tsx'
import { AppLayout } from './layout/AppLayout.tsx'
import { DashboardPage } from './pages/DashboardPage.tsx'
import { EventFavoritesTab } from './pages/events/EventFavoritesTab.tsx'
import { EventSearchTab } from './pages/events/EventSearchTab.tsx'
import { EventsPage } from './pages/events/EventsPage.tsx'
import { MoviesPage } from './pages/movies/MoviesPage.tsx'
import { CinemaTab } from './pages/movies/CinemaTab.tsx'
import { MovieSearchTab } from './pages/movies/MovieSearchTab.tsx'
import { MusicPage } from './pages/MusicPage.tsx'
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
          <Route path="favoriten" element={<EmptyState>Hier erscheinen eure Lieblingsfilme und -serien.</EmptyState>} />
          <Route path="watchlist" element={<EmptyState>Hier erscheinen Filme und Serien, die ihr noch schauen wollt.</EmptyState>} />
          <Route path="kino" element={<CinemaTab />} />
        </Route>
        <Route path="musik" element={<MusicPage />} />
        <Route path="events" element={<EventsPage />}>
          <Route index element={<EventSearchTab />} />
          <Route path="favoriten" element={<EventFavoritesTab />} />
          <Route path="tour-radar" element={<EmptyState>Hier erscheinen Konzerte eurer Lieblingskünstler.</EmptyState>} />
        </Route>
        <Route path="einstellungen" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
