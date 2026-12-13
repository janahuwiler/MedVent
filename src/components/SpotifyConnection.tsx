import { Info } from 'lucide-react'
import { useSearchParams } from 'react-router'
import type { SpotifyArtist } from '../../shared/media.ts'
import type { ApiState } from '../hooks/useApi.ts'
import { ErrorBanner } from './StatusMessage.tsx'

// Spotify verbinden oder trennen (Tour-Radar und Bereich Musik), mit den Fehlermeldungen dazu
// Nach dem Verbinden oder Trennen geht es zurück auf die Seite, von der aus es gestartet wurde.

/** Antwort von /api/spotify-me */
export type SpotifyMe = { connected: boolean; artists?: SpotifyArtist[]; error?: string }

type SpotifyConnectionProps = {
  me: ApiState<SpotifyMe>
  /** Rücksprung nach Spotify, siehe RETURN_PATHS in lib/routes/spotify-auth.ts */
  from: 'tour-radar' | 'musik'
  connectedText: string
  disconnectedText: string
}

export function SpotifyConnection({ me, from, connectedText, disconnectedText }: SpotifyConnectionProps) {
  const [params] = useSearchParams()
  const connected = me.status === 'success' && me.data.connected

  const errors = [
    params.get('spotify') === 'fehler' && 'Die Verbindung mit Spotify hat nicht geklappt. Bitte nochmals versuchen.',
    me.status === 'success' && me.data.error,
    me.status === 'error' && `Spotify-Künstler konnten nicht geladen werden: ${me.error}`,
  ].filter((message): message is string => Boolean(message))

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-area-music/20 bg-area-music/5 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
        <Info size={14} aria-hidden="true" className="hidden shrink-0 sm:block" />
        <p className="flex-1">{connected ? connectedText : disconnectedText}</p>
        {me.status !== 'loading' && (
          <a
            href={`/api/spotify-auth?action=${connected ? 'logout' : 'login'}&from=${from}`}
            className={`shrink-0 self-start rounded-md px-3 py-1.5 font-medium sm:self-auto ${
              connected
                ? 'text-muted-foreground hover:text-foreground hover:underline'
                : 'bg-area-music/20 text-area-music hover:bg-area-music/30'
            }`}
          >
            {connected ? 'Spotify trennen' : 'Mit Spotify verbinden'}
          </a>
        )}
      </div>

      {errors.map((message) => (
        <div key={message} className="mb-4">
          <ErrorBanner>{message}</ErrorBanner>
        </div>
      ))}
    </>
  )
}
