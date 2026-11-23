import { Clapperboard, Star, Tv } from 'lucide-react'
import { useState } from 'react'
import { type Movie, TMDB_POSTER_BASE } from '../../shared/media.ts'

// Karte für einen Film oder eine Serie:
// Poster, Titel, Genre, Jahr, Bewertung und Beschreibung

export function MovieCard({ movie }: { movie: Movie }) {
  const [posterFailed, setPosterFailed] = useState(false)
  const posterUrl = movie.posterPath && !posterFailed ? TMDB_POSTER_BASE + movie.posterPath : null
  const Icon = movie.type === 'serie' ? Tv : Clapperboard

  return (
    <article className="flex h-full gap-3 rounded-xl border border-border bg-card p-4">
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
        <h2 className="text-sm leading-snug font-semibold">{movie.title}</h2>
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
        {movie.overview && <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">{movie.overview}</p>}
      </div>
    </article>
  )
}
