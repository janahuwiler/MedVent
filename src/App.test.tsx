import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import { SessionContext } from './hooks/useSession.ts'
import { renderApp, testSession } from './testing/testHelpers.tsx'

const renderAt = (path: string) => renderApp(path)

const desktopNav = () => screen.getByRole('navigation', { name: 'Hauptnavigation' })
const heading = () => screen.getByRole('heading', { level: 1 })

describe('Grundlayout und Navigation', () => {
  // Die Bereichsseiten laden Daten von /api – hier nur die Navigation prüfen, ohne echte Anfrage
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ results: [] })))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('zeigt auf der Startseite das Dashboard und markiert es in der Navigation', () => {
    renderAt('/')
    expect(heading().textContent).toBe('Dashboard')
    expect(within(desktopNav()).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page')
  })

  it('enthält alle Bereiche in der Desktop- und der Smartphone-Navigation', () => {
    renderAt('/')
    const mobileNav = screen.getByRole('navigation', { name: 'Hauptnavigation mobil' })
    for (const name of ['Dashboard', 'Filme & Serien', 'Musik', 'Events', 'Einstellungen']) {
      expect(within(desktopNav()).getByRole('link', { name })).toBeDefined()
      expect(within(mobileNav).getByRole('link', { name })).toBeDefined()
    }
  })

  it('wechselt per Klick die Seite', () => {
    renderAt('/')
    fireEvent.click(within(desktopNav()).getByRole('link', { name: 'Filme & Serien' }))
    expect(heading().textContent).toBe('Filme & Serien')
    expect(within(desktopNav()).getByRole('link', { name: 'Filme & Serien' }).getAttribute('aria-current')).toBe('page')
    expect(within(desktopNav()).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull()
  })

  it('zeigt bei unbekannten Adressen eine Hinweisseite mit Weg zurück', () => {
    renderAt('/gibt-es-nicht')
    expect(heading().textContent).toBe('Seite nicht gefunden')
    fireEvent.click(screen.getByRole('link', { name: 'Zum Dashboard' }))
    expect(heading().textContent).toBe('Dashboard')
  })

  it('zeigt das angemeldete Profil und wechselt auf Klick zu «Wer bist du?»', () => {
    const session = testSession()
    render(
      <SessionContext value={session}>
        <MemoryRouter>
          <App />
        </MemoryRouter>
      </SessionContext>,
    )
    // Seitenleiste (Desktop) und Kopfzeile (Smartphone)
    const buttons = screen.getAllByRole('button', { name: /Anna.*Profil wechseln/ })
    expect(buttons).toHaveLength(2)
    fireEvent.click(buttons[0])
    expect(session.switchProfile).toHaveBeenCalled()
  })
})
