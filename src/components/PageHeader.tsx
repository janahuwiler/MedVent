import type { ReactNode } from 'react'

// Seitentitel mit optionaler Unterzeile – auf jeder Seite gleich aufgebaut

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children && <p className="mt-1 text-sm text-muted-foreground">{children}</p>}
    </div>
  )
}
