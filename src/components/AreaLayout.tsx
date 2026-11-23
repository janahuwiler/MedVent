import type { LucideIcon } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'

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
}

type AreaLayoutProps = {
  title: string
  subtitle: string
  icon: LucideIcon
  /** Tailwind-Klassen der Bereichsfarbe, ausgeschrieben, damit Tailwind sie findet */
  colorClass: string
  borderClass: string
  tabs: AreaTab[]
}

export function AreaLayout({ title, subtitle, icon: Icon, colorClass, borderClass, tabs }: AreaLayoutProps) {
  return (
    <>
      <div className="mb-5 border-b border-border">
        <div className="mb-1 flex items-center gap-3">
          <Icon size={22} aria-hidden="true" className={colorClass} />
          <h1 className="text-2xl font-bold">{title}</h1>
        </div>
        <p className="mb-5 text-sm text-muted-foreground">{subtitle}</p>

        <nav aria-label={`Register ${title}`} className="-mb-px flex gap-1 overflow-x-auto">
          {tabs.map(({ path, label, icon: TabIcon }) => (
            <NavLink
              key={path}
              to={path}
              end
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? `${borderClass} text-foreground` : 'border-transparent text-muted-foreground hover:text-foreground'
                }`
              }
            >
              <TabIcon size={14} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>

      <Outlet />
    </>
  )
}
