import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

// Bausteine Dashboard

/** Farben pro Bereich */
const TONES = {
  movies: { text: 'text-area-movies', border: 'border-area-movies/20', soft: 'bg-area-movies/10' },
  music: { text: 'text-area-music', border: 'border-area-music/20', soft: 'bg-area-music/10' },
  events: { text: 'text-area-events', border: 'border-area-events/20', soft: 'bg-area-events/10' },
  dashboard: { text: 'text-area-dashboard', border: 'border-area-dashboard/20', soft: 'bg-area-dashboard/10' },
  favorite: { text: 'text-favorite', border: 'border-favorite/20', soft: 'bg-favorite/10' },
} as const

type Tone = keyof typeof TONES

type FeatureCardProps = { label: string; icon: LucideIcon; tone: Tone; to: string; children: ReactNode }

/** Grosse Karte mit Verlauf */
export function FeatureCard({ label, icon: Icon, tone, to, children }: FeatureCardProps) {
  const { text, border, soft } = TONES[tone]
  return (
    <Link
      to={to}
      className={`flex gap-4 rounded-xl border bg-gradient-to-br from-card to-background p-5 transition-opacity hover:opacity-90 ${border}`}
    >
      <span className={`flex size-14 shrink-0 items-center justify-center rounded-xl border ${border} ${soft}`}>
        <Icon size={24} aria-hidden="true" className={text} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className={`mb-1 text-xs font-semibold tracking-widest uppercase ${text}`}>{label}</h2>
        {children}
      </div>
    </Link>
  )
}

type StatCardProps = {
  label: string
  /** null = wird geladen */
  value: number | null
  sub: string
  icon: LucideIcon
  tone: Tone
  /** Schnellzugriff in den Bereich */
  to: string
}

export function StatCard({ label, value, sub, icon: Icon, tone, to }: StatCardProps) {
  const { text, border, soft } = TONES[tone]
  return (
    <Link to={to} className={`flex flex-col gap-1 rounded-xl border bg-card p-4 transition-colors hover:bg-muted ${border}`}>
      <span className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{label}</span>
        <span className={`rounded-lg p-1.5 ${soft}`}>
          <Icon size={14} aria-hidden="true" className={text} />
        </span>
      </span>
      <span className={`text-2xl font-bold ${text}`}>{value ?? '–'}</span>
      <span className="truncate text-xs text-muted-foreground">{sub}</span>
    </Link>
  )
}

type PanelProps = {
  title: string
  icon: LucideIcon
  tone: Tone
  /** Ziel von «Alle →»; ohne Angabe kein Link */
  to?: string
  children: ReactNode
}

/** Liste mit Kopfzeile */
export function Panel({ title, icon: Icon, tone, to, children }: PanelProps) {
  const { text, border, soft } = TONES[tone]
  return (
    <section className={`overflow-hidden rounded-xl border bg-card ${border}`}>
      <div className={`flex items-center justify-between border-b px-4 py-3 ${border} ${soft}`}>
        <h2 className={`flex items-center gap-2 text-sm font-semibold ${text}`}>
          <Icon size={14} aria-hidden="true" /> {title}
        </h2>
        {to && (
          <Link to={to} className="text-xs text-muted-foreground transition-colors hover:text-foreground">
            Alle <span aria-hidden="true">→</span>
            <span className="sr-only"> {title}</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

/** Hinweis in einer Liste: lädt, leer oder nicht verfügbar */
export function PanelNote({ children }: { children: ReactNode }) {
  return <p className="px-4 py-3 text-xs text-muted-foreground italic">{children}</p>
}

type RowProps = {
  title: string
  sub: string
  /** rechts, z. B. Datum */
  aside?: ReactNode
  /** links, z. B. Rang oder Bild */
  lead?: ReactNode
}

export function Row({ title, sub, aside, lead }: RowProps) {
  return (
    <li className="flex items-center gap-3 border-t border-border px-4 py-2.5 first:border-t-0">
      {lead}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{title}</p>
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
      {aside && <div className="shrink-0 text-right text-xs text-muted-foreground">{aside}</div>}
    </li>
  )
}
