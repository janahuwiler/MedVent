import { CalendarDays, Film, LayoutDashboard, type LucideIcon, Music, Settings } from 'lucide-react'

// Einträge der Navigation – eine Liste für Seitenleiste (Desktop) und untere Leiste (Smartphone)

export type NavItem = {
  path: string
  label: string
  icon: LucideIcon
  /** Tailwind-Klasse der Bereichsfarbe (ausgeschrieben, damit Tailwind sie findet) */
  colorClass: string
}

export const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard, colorClass: 'text-area-dashboard' },
  { path: '/filme', label: 'Filme & Serien', icon: Film, colorClass: 'text-area-movies' },
  { path: '/musik', label: 'Musik', icon: Music, colorClass: 'text-area-music' },
  { path: '/events', label: 'Events', icon: CalendarDays, colorClass: 'text-area-events' },
]

/** Steht in der Seitenleiste abgesetzt unten */
export const NAV_SETTINGS: NavItem = {
  path: '/einstellungen',
  label: 'Einstellungen',
  icon: Settings,
  colorClass: 'text-area-settings',
}
