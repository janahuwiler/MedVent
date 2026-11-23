import { Star } from 'lucide-react'
import { useParams } from 'react-router'
import { type Movie, TMDB_POSTER_LARGE } from '../../shared/media.ts'
import { DetailHeader, DetailLayout, ExternalButton } from '../components/DetailLayout.tsx'
import { useApi } from '../hooks/useApi.ts'
import { KIND_STYLES } from '../media/mediaKinds.ts'
import { NotFoundPage } from './NotFoundPage.tsx'

// Detailseite Film oder Serie: /filme/film/:id bzw. /filme/serie/:id

export function MovieDetailPage() {
  const { type, id } = useParams()
  const valid = (type === 'film' || type === 'serie') && /^\d+$/.test(id ?? '')
  const state = useApi<Movie>(valid ? `/api/tmdb?type=${type}&id=${id}` : null)

  if (!valid) return <NotFoundPage />

  const style = KIND_STYLES[type === 'serie' ? 'series' : 'movie']
  const tmdbUrl = `https://www.themoviedb.org/${type === 'serie' ? 'tv' : 'movie'}/${id}`

  return (
    <DetailLayout state={state} fallbackPath="/filme" notFoundLabel={style.label}>
      {(movie) => (
        <DetailHeader
          title={movie.title}
          facts={[style.label, movie.year === '–' ? '' : movie.year, movie.genre]}
          src={movie.posterPath ? TMDB_POSTER_LARGE + movie.posterPath : null}
          icon={style.icon}
          colorClass={style.colorClass}
        >
          {movie.rating > 0 && (
            <p className="flex items-center gap-1 text-amber-400">
              <Star size={16} aria-hidden="true" className="fill-current" />
              <span>
                {movie.rating.toFixed(1)} <span className="text-muted-foreground">/ 10 auf TMDB</span>
              </span>
            </p>
          )}
          <p className="max-w-prose leading-relaxed text-muted-foreground">
            {movie.overview || 'Keine Beschreibung vorhanden.'}
          </p>
          <ExternalButton href={tmdbUrl}>Auf TMDB ansehen</ExternalButton>
        </DetailHeader>
      )}
    </DetailLayout>
  )
}
