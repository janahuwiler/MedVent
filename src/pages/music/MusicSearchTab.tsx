import { useState } from 'react'
import type { SpotifyAlbum, SpotifyArtist } from '../../../shared/media.ts'
import { AlbumCard, ArtistCard, MUSIC_GRID_CLASS } from '../../components/MusicCard.tsx'
import { SearchField } from '../../components/SearchField.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { useDebouncedValue } from '../../hooks/useDebouncedValue.ts'

// Register «Suche» im Bereich Musik
// Leeres Suchfeld: Neuerscheinungen; sonst Künstler und Alben bei Spotify suchen

/** Wartezeit nach dem letzten Tastendruck, bevor gesucht wird */
const SEARCH_DELAY_MS = 400

const HEADING_CLASS = 'mb-3 text-xs font-semibold tracking-widest text-muted-foreground uppercase'

function NewReleases() {
  const state = useApi<{ results: SpotifyAlbum[] }>('/api/spotify?list=new-releases')

  return (
    <>
      <p className="mb-4 text-xs text-muted-foreground italic">Neuerscheinungen der letzten zwei Wochen:</p>
      {state.status === 'loading' && <LoadingLine>Lade Neuerscheinungen von Spotify…</LoadingLine>}
      {state.status === 'error' && <ErrorBanner>{state.error}</ErrorBanner>}
      {state.status === 'success' && state.data.results.length === 0 && (
        <EmptyState>Keine Neuerscheinungen gefunden.</EmptyState>
      )}
      {state.status === 'success' && (
        <ul className={MUSIC_GRID_CLASS}>
          {state.data.results.map((album) => (
            <li key={album.id}>
              <AlbumCard album={album} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function SearchResults({ query }: { query: string }) {
  const state = useApi<{ artists: SpotifyArtist[]; albums: SpotifyAlbum[] }>(
    `/api/spotify?q=${encodeURIComponent(query)}`,
  )

  if (state.status === 'loading') return <LoadingLine>Lade Daten von Spotify…</LoadingLine>
  if (state.status === 'error') return <ErrorBanner>{state.error}</ErrorBanner>
  if (state.status !== 'success') return null

  const { artists, albums } = state.data
  if (artists.length === 0 && albums.length === 0) return <EmptyState>Keine Ergebnisse gefunden.</EmptyState>

  return (
    <div className="space-y-6">
      {artists.length > 0 && (
        <section>
          <h2 className={HEADING_CLASS}>Künstler</h2>
          <ul className={MUSIC_GRID_CLASS}>
            {artists.map((artist) => (
              <li key={artist.id}>
                <ArtistCard artist={artist} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {albums.length > 0 && (
        <section>
          <h2 className={HEADING_CLASS}>Alben</h2>
          <ul className={MUSIC_GRID_CLASS}>
            {albums.map((album) => (
              <li key={album.id}>
                <AlbumCard album={album} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export function MusicSearchTab() {
  const [input, setInput] = useState('')
  const query = useDebouncedValue(input.trim(), SEARCH_DELAY_MS)

  return (
    <>
      <SearchField
        label="Künstler oder Album suchen"
        placeholder="Künstler oder Album suchen via Spotify…"
        value={input}
        onChange={setInput}
        className="mb-4"
      />

      {query ? <SearchResults query={query} /> : <NewReleases />}
    </>
  )
}
