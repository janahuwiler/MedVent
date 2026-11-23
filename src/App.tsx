import { Route, Routes } from 'react-router'
import { AppLayout } from './layout/AppLayout.tsx'
import { DashboardPage } from './pages/DashboardPage.tsx'
import { EventsPage } from './pages/EventsPage.tsx'
import { MovieDetailPage } from './pages/MovieDetailPage.tsx'
import { MoviesPage } from './pages/MoviesPage.tsx'
import { MusicPage } from './pages/MusicPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { SearchPage } from './pages/SearchPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'

// Alle Seiten der App mit ihrer Adresse
// Jede Seite wird im Grundlayout (Navigation + Suche) angezeigt

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="filme" element={<MoviesPage />} />
        <Route path="filme/:type/:id" element={<MovieDetailPage />} />
        <Route path="musik" element={<MusicPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="suche" element={<SearchPage />} />
        <Route path="einstellungen" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
