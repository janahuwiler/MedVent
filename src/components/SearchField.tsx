import { Search } from 'lucide-react'

// Suchfeld der Bereiche (Filme, Musik, Events): Lupe, vorgelesene Beschriftung, höchstens 100 Zeichen

type SearchFieldProps = {
  /** vorgelesene Beschriftung, z. B. «Film oder Serie suchen» */
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  /** zusätzliche Klassen für Abstand oder Breite */
  className?: string
}

export function SearchField({ label, placeholder, value, onChange, className = '' }: SearchFieldProps) {
  return (
    <label className={`flex items-center gap-2 rounded-lg border border-border bg-muted px-3 ${className}`}>
      <Search size={14} aria-hidden="true" className="text-muted-foreground" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={100}
        className="flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
      />
    </label>
  )
}
