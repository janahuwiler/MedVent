import { ArrowLeft, ExternalLink, type LucideIcon } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { ApiState } from '../hooks/useApi.ts'
import { PageHeader } from './PageHeader.tsx'
import { ErrorBanner, LoadingLine } from './StatusMessage.tsx'

// Gemeinsames Gerüst aller Detailseiten (Film/Serie, Album, Event)
//
//   ← Zurück
//   [Bild]  Titel
//           Art · Eckdaten
//           Inhalt der jeweiligen Seite
//
// Lade-, Fehler- und «nicht gefunden»-Zustand werden hier einheitlich behandelt.

/** Zurück zur vorherigen Seite, z. B. zur Suche; beim direkten Aufruf zum Bereich (fallbackPath) */
function BackButton({ fallbackPath }: { fallbackPath: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  // "default" = erste Seite dieses Tabs, es gibt nichts, wohin man zurückkehren könnte
  const hasHistory = location.key !== 'default'

  return (
    <button
      type="button"
      onClick={() => void (hasHistory ? navigate(-1) : navigate(fallbackPath))}
      className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft size={16} aria-hidden="true" /> Zurück
    </button>
  )
}

/** Grosses Bild der Detailseite; ohne Bild oder wenn es nicht lädt, erscheint das Icon der Medienart */
function DetailImage({ src, icon: Icon, colorClass, wide }: DetailImageProps) {
  const [failed, setFailed] = useState(false)
  const size = wide ? 'aspect-video w-full sm:w-80' : 'aspect-[2/3] w-40 sm:w-48'

  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted ${size}`}>
      {src && !failed ? (
        <img src={src} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <Icon size={40} aria-hidden="true" className={colorClass} />
      )}
    </div>
  )
}

type DetailImageProps = {
  src: string | null
  icon: LucideIcon
  colorClass: string
  /** 16:9 (Event) statt Hochformat (Poster, Cover) */
  wide?: boolean
}

type DetailLayoutProps<T> = {
  state: ApiState<T>
  /** Bereich, zu dem «Zurück» beim direkten Aufruf führt, z. B. "/filme" */
  fallbackPath: string
  /** z. B. "Film" – für den Hinweis «Film nicht gefunden» */
  notFoundLabel: string
  children: (data: T) => ReactNode
}

/** Wählt je nach Ladezustand die passende Anzeige; die eigentliche Seite kommt aus children(data). */
export function DetailLayout<T>({ state, fallbackPath, notFoundLabel, children }: DetailLayoutProps<T>) {
  return (
    <>
      <BackButton fallbackPath={fallbackPath} />
      {(state.status === 'loading' || state.status === 'idle') && <LoadingLine>Wird geladen…</LoadingLine>}
      {state.status === 'error' && <ErrorBanner>{state.error}</ErrorBanner>}
      {state.status === 'not-found' && (
        <PageHeader title={`${notFoundLabel} nicht gefunden`}>
          Der Eintrag existiert nicht oder wurde bei der Quelle entfernt.
        </PageHeader>
      )}
      {state.status === 'success' && children(state.data)}
    </>
  )
}

type DetailHeaderProps = DetailImageProps & {
  title: string
  /** Art und Eckdaten, z. B. ["Film", "2021", "Science-Fiction"] – leere Angaben fallen weg */
  facts: string[]
  children?: ReactNode
}

/** Kopf der Detailseite mit Bild, Titel und Eckdaten; darunter der Inhalt der Seite */
export function DetailHeader({ title, facts, children, ...image }: DetailHeaderProps) {
  return (
    <div className={`flex flex-col gap-6 ${image.wide ? '' : 'sm:flex-row'}`}>
      <DetailImage {...image} />
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className={`mt-2 text-sm font-medium ${image.colorClass}`}>{facts.filter(Boolean).join(' · ')}</p>
        <div className="mt-4 space-y-4 text-sm">{children}</div>
      </div>
    </div>
  )
}

/** Link zur Quelle, z. B. «In Spotify öffnen» – öffnet in einem neuen Tab */
export function ExternalButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
    >
      {children} <ExternalLink size={14} aria-hidden="true" />
      <span className="sr-only">(öffnet in neuem Tab)</span>
    </a>
  )
}
