import { Heart } from 'lucide-react'
import type { Movie } from '../../../shared/media.ts'
import { ListHeader } from '../../components/ListHeader.tsx'
import { MovieCard } from '../../components/MovieCard.tsx'
import { EmptyState, LoadingLine } from '../../components/StatusMessage.tsx'
import { useTrackedMovies } from '../../hooks/useTrackedMovies.ts'

// Register «Favoriten» im Bereich Filme: eigene Favoriten aus der Datenbank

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
        title="Deine Film-Favoriten"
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
