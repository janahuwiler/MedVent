import { BookmarkPlus, Heart } from 'lucide-react'
import type { Movie } from '../../../shared/media.ts'
import { ListHeader } from '../../components/ListHeader.tsx'
import { MovieCard } from '../../components/MovieCard.tsx'
import { EmptyState, LoadingLine } from '../../components/StatusMessage.tsx'
import { useTrackedMovies } from '../../hooks/useTrackedMovies.ts'

// Register «Favoriten» und «Watchlist» im Bereich Filme: gespeicherte Filme und Serien aus der Datenbank

function MovieGrid({ movies, emptyText }: { movies: Movie[]; emptyText: string }) {
  if (movies.length === 0) return <EmptyState>{emptyText}</EmptyState>
  return (
    <ul className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
      {movies.map((movie) => (
        <li key={`${movie.type}-${movie.id}`}>
          <MovieCard movie={movie} />
        </li>
      ))}
    </ul>
  )
}

export function MovieFavoritesTab() {
  const { favorites, error } = useTrackedMovies()

  return (
    <>
      <ListHeader
        title="Gemeinsame Film-Favoriten"
        hint="Manuell über Suche gespeichert"
        icon={Heart}
        colorClass="text-favorite"
        boxClass="border-favorite/20 bg-favorite/10"
        count={favorites?.length}
      />
      {!favorites && !error && <LoadingLine>Lade Favoriten…</LoadingLine>}
      {favorites && (
        <MovieGrid movies={favorites} emptyText="Noch keine Favoriten. Klicke auf das Herz in der Suche." />
      )}
    </>
  )
}

export function WatchlistTab() {
  const { watchlist, error } = useTrackedMovies()

  return (
    <>
      <ListHeader
        title="Familien-Watchlist"
        hint="Filme und Serien, die wir noch schauen wollen"
        icon={BookmarkPlus}
        colorClass="text-area-movies"
        boxClass="border-area-movies/20 bg-area-movies/10"
        count={watchlist?.length}
      />
      {!watchlist && !error && <LoadingLine>Lade Watchlist…</LoadingLine>}
      {watchlist && (
        <MovieGrid
          movies={watchlist}
          emptyText="Noch nichts auf der Watchlist. Klicke auf das Lesezeichen in der Suche."
        />
      )}
    </>
  )
}
