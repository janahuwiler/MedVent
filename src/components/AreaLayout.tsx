import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { ErrorBanner } from './StatusMessage.tsx'

// Gerüst einer Bereichsseite (Filme, Musik, Events):
//
//   [Icon] Titel
//   Untertitel
//   Register 1 | Register 2 | Register 3      ← jedes Register hat eine eigene Adresse
//   ─────────────────────────────────────
//   Inhalt des gewählten Registers (<Outlet />)

export type AreaTab = {
  /** relativ zum Bereich, "" = erstes Register (z. B. /filme) */
  path: string
  label: string
  icon: LucideIcon
  /** Zähler neben dem Namen; ohne Angabe oder bei 0 nicht sichtbar */
  count?: number
}

type AreaLayoutProps = {
  title: string
  subtitle: string
  icon: LucideIcon
  /** Tailwind-Klassen der Bereichsfarbe, ausgeschrieben, damit Tailwind sie findet */
  colorClass: string
  borderClass: string
  tabs: AreaTab[]
  /** Fehler, der alle Register betrifft, z. B. beim Speichern von Favoriten */
  error?: string | null
  /** Hinweis über allen Registern, z. B. die Spotify-Verbindung im Bereich Musik */
  notice?: ReactNode
}

export function AreaLayout({ title, subtitle, icon: Icon, colorClass, borderClass, tabs, error, notice }: AreaLayoutProps) {
  return (
    <>
      <div className="mb-5 border-b border-border">
        <div className="mb-1 flex items-center gap-3">
          <Icon size={22} aria-hidden="true" className={colorClass} />
          <h1 className="text-2xl font-bold">{title}</h1>
        </div>
        <p className="mb-5 text-sm text-muted-foreground">{subtitle}</p>

        {/* Smartphone: nur Icons, gleichmässig verteilt – ab Tablet-Breite Icon und Text */}
        <nav aria-label={`Register ${title}`} className="-mb-px flex gap-1 sm:overflow-x-auto">
          {tabs.map(({ path, label, icon: TabIcon, count }) => (
            <NavLink
              key={path}
              to={path}
              end
              className={({ isActive }) =>
                `flex flex-1 items-center justify-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors sm:flex-none sm:shrink-0 ${
                  isActive ? `${borderClass} text-foreground` : 'border-transparent text-muted-foreground hover:text-foreground'
                }`
              }
            >
              <TabIcon aria-hidden="true" className="size-5 sm:size-3.5" />
              {/* auf dem Smartphone unsichtbar */}
              <span className="sr-only sm:not-sr-only">{label}</span>{' '}
              {count ? (
                <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-xs font-bold text-primary">{count}</span>
              ) : null}
            </NavLink>
          ))}
        </nav>
      </div>

      {notice}
      {error && (
        <div className="mb-4">
          <ErrorBanner>{error}</ErrorBanner>
        </div>
      )}
      <Outlet />
    </>
  )
}
