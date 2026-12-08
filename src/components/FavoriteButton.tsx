import { Heart } from 'lucide-react'

// Herz zum Speichern und Entfernen eines Favoriten – gleich auf allen Karten

type FavoriteButtonProps = {
  /** vorgelesener Name, z. B. «Bastille als Favorit speichern» */
  label: string
  active: boolean
  /** z. B. solange die Favoriten laden */
  disabled?: boolean
  onToggle: () => void
  /** zusätzliche Klassen, z. B. ein negativer Rand zum Ausgleich des Innenabstands */
  className?: string
}

export function FavoriteButton({ label, active, disabled = false, onToggle, className = '' }: FavoriteButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      aria-label={label}
      onClick={onToggle}
      className={`shrink-0 p-1.5 transition-colors enabled:hover:text-favorite ${
        active ? 'text-favorite' : 'text-muted-foreground'
      } ${className}`}
    >
      <Heart size={16} aria-hidden="true" className={active ? 'fill-current' : ''} />
    </button>
  )
}
