import type { Movie } from '../../../shared/media.ts'
import { MovieCard } from '../../components/MovieCard.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'

// Register «Kino-Planer» im Bereich Filme
// Zeigt die Filme, die zurzeit in der Schweiz im Kino laufen.
// Kinobesuche planen (Kino, Datum, wer kommt mit) folgt mit der Datenbank-Anbindung.

export function CinemaTab() {
  const state = useApi<{ results: Movie[] }>('/api/tmdb?list=now-playing')

  return (
    <>
      <h2 className="mb-3 text-xs font-semibold tracking-widest text-muted-foreground uppercase">Jetzt im Kino</h2>

      {state.status === 'loading' && <LoadingLine>Lade aktuelle Kinofilme von TMDB…</LoadingLine>}
      {state.status === 'error' && <ErrorBanner>{state.error}</ErrorBanner>}
      {state.status === 'success' && state.data.results.length === 0 && (
        <EmptyState>Keine aktuellen Kinofilme gefunden.</EmptyState>
      )}

      {state.status === 'success' && (
        <ul className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {state.data.results.map((movie) => (
            <li key={movie.id}>
              <MovieCard movie={movie} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
