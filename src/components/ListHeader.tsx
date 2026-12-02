import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

// Kopf einer gespeicherten Liste (Favoriten, Watchlist): Icon, Titel, Hinweis und Anzahl

type ListHeaderProps = {
  title: string
  hint: string
  icon: LucideIcon
  /** Tailwind-Klassen der Farbe, ausgeschrieben, damit Tailwind sie findet */
  colorClass: string
  boxClass: string
  /** ohne Angabe nicht sichtbar, z. B. solange geladen wird */
  count?: number
  /** Text nach der Anzahl */
  countLabel?: string
  /** Inhalt rechts statt der Anzahl, z. B. die Mitglieder */
  aside?: ReactNode
}

export function ListHeader({
  title,
  hint,
  icon: Icon,
  colorClass,
  boxClass,
  count,
  countLabel = 'gespeichert',
  aside,
}: ListHeaderProps) {
  return (
    <div className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${boxClass}`}>
      <div className="flex items-center gap-3">
        <Icon size={15} aria-hidden="true" className={colorClass} />
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
      </div>
      {aside ??
        (count !== undefined && <span className={`shrink-0 text-xs font-medium ${colorClass}`}>{count} {countLabel}</span>)}
    </div>
  )
}
