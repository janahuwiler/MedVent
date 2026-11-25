import { BookmarkPlus, Clapperboard, Heart, Star, Tv } from 'lucide-react'
import { useState } from 'react'
import { type Movie, TMDB_POSTER_BASE } from '../../shared/media.ts'
import { useTrackedMovies } from '../hooks/useTrackedMovies.ts'
import { ExpandableText } from './ExpandableText.tsx'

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
      <button
        type="button"
        disabled={loading}
        aria-pressed={isFavorite}
        aria-label={`${movie.title} als Favorit merken`}
        onClick={() => void toggle(movie, 'favorite')}
        className={`p-1.5 transition-colors enabled:hover:text-favorite ${isFavorite ? 'text-favorite' : 'text-muted-foreground'}`}
      >
        <Heart size={16} aria-hidden="true" className={isFavorite ? 'fill-current' : ''} />
      </button>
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
  const [posterFailed, setPosterFailed] = useState(false)
  const posterUrl = movie.posterPath && !posterFailed ? TMDB_POSTER_BASE + movie.posterPath : null
  const Icon = movie.type === 'serie' ? Tv : Clapperboard

  return (
    <article className="flex min-h-46 gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex h-[76px] w-[54px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-area-movies/30 bg-area-movies/10">
        {posterUrl ? (
          <img
            src={posterUrl}
            alt=""
            loading="lazy"
            onError={() => setPosterFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <Icon size={20} aria-hidden="true" className="text-area-movies" />
        )}
      </div>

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
