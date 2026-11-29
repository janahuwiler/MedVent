import { Clapperboard, Tv } from 'lucide-react'
import { useState } from 'react'
import type { Movie } from '../../../shared/media.ts'
import { MovieCard } from '../../components/MovieCard.tsx'
import { SearchField } from '../../components/SearchField.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { useDebouncedValue } from '../../hooks/useDebouncedValue.ts'

// Register «Suche» im Bereich Filme
// Leeres Suchfeld: Trending diese Woche; sonst Suche bei TMDB, wahlweise nur Filme oder nur Serien

const TYPE_FILTERS = [
  { value: 'alle', label: 'Alle', icon: null },
  { value: 'film', label: 'Filme', icon: Clapperboard },
  { value: 'serie', label: 'Serien', icon: Tv },
] as const

type TypeFilter = (typeof TYPE_FILTERS)[number]['value']

/** Wartezeit nach dem letzten Tastendruck, bevor gesucht wird */
const SEARCH_DELAY_MS = 400

export function MovieSearchTab() {
  const [input, setInput] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('alle')
  const query = useDebouncedValue(input.trim(), SEARCH_DELAY_MS)

  const state = useApi<{ results: Movie[] }>(
    query ? `/api/tmdb?q=${encodeURIComponent(query)}` : '/api/tmdb?list=trending',
  )
  const movies =
    state.status === 'success'
      ? state.data.results.filter((m) => typeFilter === 'alle' || m.type === typeFilter)
      : []

  return (
    <>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <SearchField
          label="Film oder Serie suchen"
          placeholder="Film oder Serie suchen via TMDB…"
          value={input}
          onChange={setInput}
          className="flex-1"
        />

        <div role="group" aria-label="Art" className="flex overflow-hidden rounded-lg border border-border">
          {TYPE_FILTERS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={typeFilter === value}
              onClick={() => setTypeFilter(value)}
              className={`flex flex-1 items-center justify-center gap-1 px-3 py-2 text-xs font-medium transition-colors ${
                typeFilter === value ? 'bg-area-movies text-background' : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {Icon && <Icon size={12} aria-hidden="true" />}
              {label}
            </button>
          ))}
        </div>
      </div>

      {!query && <p className="mb-4 text-xs text-muted-foreground italic">Trending diese Woche:</p>}

      {state.status === 'loading' && <LoadingLine>Lade Daten von TMDB…</LoadingLine>}
      {state.status === 'error' && <ErrorBanner>{state.error}</ErrorBanner>}
      {state.status === 'success' && movies.length === 0 && <EmptyState>Keine Ergebnisse gefunden.</EmptyState>}

      <ul className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {movies.map((movie) => (
          <li key={`${movie.type}-${movie.id}`}>
            <MovieCard movie={movie} />
          </li>
        ))}
      </ul>
    </>
  )
}
