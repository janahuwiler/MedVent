import { BookmarkPlus, Clapperboard, Star, Tv } from 'lucide-react'
import { type Movie, TMDB_POSTER_BASE } from '../../shared/media.ts'
import { useTrackedMovies } from '../hooks/useTrackedMovies.ts'
import { CoverImage } from './CoverImage.tsx'
import { ExpandableText } from './ExpandableText.tsx'
import { FavoriteButton } from './FavoriteButton.tsx'

// Karte für einen Film oder eine Serie:
// Poster, Titel, Herz (Favorit), Lesezeichen (Watchlist), Genre, Jahr, Bewertung und Beschreibung

function MovieActions({ movie }: { movie: Movie }) {
  const { favorites, error, isOnList, toggle } = useTrackedMovies()
  const loading = !favorites
  // ohne Datenbank keine Buttons
  if (loading && error) return null

  const isFavorite = isOnList(movie, 'favorite')
  const isWatchlist = isOnList(movie, 'watchlist')

  return (
    <div className="-m-1.5 flex shrink-0">
      <FavoriteButton
        label={`${movie.title} als Favorit speichern`}
        active={isFavorite}
        disabled={loading}
        onToggle={() => void toggle(movie, 'favorite')}
      />
      <button
        type="button"
        disabled={loading}
        aria-pressed={isWatchlist}
        aria-label={`${movie.title} auf die Watchlist`}
        onClick={() => void toggle(movie, 'watchlist')}
        className={`p-1.5 transition-colors enabled:hover:text-area-movies ${isWatchlist ? 'text-area-movies' : 'text-muted-foreground'}`}
      >
        <BookmarkPlus size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

export function MovieCard({ movie }: { movie: Movie }) {

  return (
    <article className="flex min-h-46 gap-3 rounded-xl border border-border bg-card p-4">
      <CoverImage
        src={movie.posterPath ? TMDB_POSTER_BASE + movie.posterPath : null}
        icon={movie.type === 'serie' ? Tv : Clapperboard}
        className="h-[76px] w-[54px] rounded-lg border border-area-movies/30 bg-area-movies/10"
        iconClassName="text-area-movies"
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h2 className="line-clamp-2 text-sm leading-snug font-semibold" title={movie.title}>
            {movie.title}
          </h2>
          <MovieActions movie={movie} />
        </div>
        <div className="mt-1 mb-2 flex flex-wrap items-center gap-2 text-xs">
          {movie.genre && <span className="rounded bg-area-movies/15 px-1.5 py-0.5 text-area-movies">{movie.genre}</span>}
          <span className="text-muted-foreground">{movie.type === 'serie' ? 'Serie' : 'Film'}</span>
          {movie.year !== '–' && <span className="text-muted-foreground">{movie.year}</span>}
          {movie.rating > 0 && (
            <span className="flex items-center gap-0.5 text-amber-400">
              <Star size={10} aria-hidden="true" className="fill-current" />
              <span className="sr-only">Bewertung</span>
              {movie.rating.toFixed(1)}
            </span>
          )}
        </div>
        {movie.overview && <ExpandableText text={movie.overview} />}
      </div>
    </article>
  )
}
