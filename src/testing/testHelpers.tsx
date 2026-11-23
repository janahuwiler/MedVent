import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import App from '../App.tsx'

// Hilfsfunktionen für Seitentests

/** Ersetzt fetch: jede Anfrage erhält dieselbe Antwort; die Adressen lassen sich am Rückgabewert prüfen */
export function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async (_path: string) => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Rendert die ganze App; mehrere Adressen = Verlauf, die letzte ist die aktuelle Seite */
export function renderApp(...paths: string[]) {
  return render(
    <MemoryRouter initialEntries={paths} initialIndex={paths.length - 1}>
      <App />
    </MemoryRouter>,
  )
}

/** Hauptüberschrift der aktuellen Seite */
export const pageHeading = () => screen.getByRole('heading', { level: 1 })
