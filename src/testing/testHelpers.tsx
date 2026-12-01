import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import type { Member } from '../../shared/auth.ts'
import App from '../App.tsx'
import { SessionContext, type SessionValue } from '../hooks/useSession.ts'

// Hilfsfunktionen für Seitentests

/** Ersetzt fetch: jede Anfrage erhält dieselbe Antwort; die Adressen lassen sich am Rückgabewert prüfen */
export function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async (_path: string) => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Angemeldetes Profil in den Seitentests (die Anmeldung selbst testet SessionGate.test.tsx) */
export const TEST_MEMBER: Member = { id: 'm-anna', name: 'Anna' }

export function testSession(overrides: Partial<SessionValue> = {}): SessionValue {
  return { member: TEST_MEMBER, switchProfile: vi.fn(async () => {}), logout: vi.fn(async () => {}), ...overrides }
}

/** Rendert die ganze App, angemeldet als TEST_MEMBER; mehrere Adressen = Verlauf, die letzte ist die aktuelle Seite */
export function renderApp(...paths: string[]) {
  return render(
    <SessionContext value={testSession()}>
      <MemoryRouter initialEntries={paths} initialIndex={paths.length - 1}>
        <App />
      </MemoryRouter>
    </SessionContext>,
  )
}

/** Hauptüberschrift der aktuellen Seite */
export const pageHeading = () => screen.getByRole('heading', { level: 1 })
