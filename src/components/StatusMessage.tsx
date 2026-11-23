import { LoaderCircle, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

// Einheitliche Hinweise für Laden, Fehler und leere Ergebnisse

export function LoadingLine({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <LoaderCircle size={16} aria-hidden="true" className="animate-spin" /> {children}
    </p>
  )
}

export function ErrorBanner({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-red-300"
    >
      <TriangleAlert size={16} aria-hidden="true" className="shrink-0" /> {children}
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="mt-12 text-center text-sm text-muted-foreground">{children}</p>
}
