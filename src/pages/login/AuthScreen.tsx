import type { ReactNode } from 'react'

// Rahmen der Anmeldeseiten: zentrierte Karte mit dem Namen der App

export function AuthScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 sm:p-8">
        <p className="mb-6 text-center text-xl font-bold text-primary">MedVent</p>
        <h1 className="mb-6 text-center text-lg font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  )
}

/** Hauptbutton der Anmeldeformulare */
export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full rounded-lg bg-primary py-2 text-sm font-medium text-white enabled:hover:bg-primary/90 disabled:opacity-60"
    >
      {children}
    </button>
  )
}
