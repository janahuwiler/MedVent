import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App.tsx'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

const desktopNav = () => screen.getByRole('navigation', { name: 'Hauptnavigation' })
const heading = () => screen.getByRole('heading', { level: 1 })

describe('Grundlayout und Navigation', () => {
  afterEach(cleanup)

  it('zeigt auf der Startseite das Dashboard und markiert es in der Navigation', () => {
    renderAt('/')
    expect(heading().textContent).toBe('Dashboard')
    expect(within(desktopNav()).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page')
  })

  it('enthält alle Bereiche in der Desktop- und der Smartphone-Navigation', () => {
    renderAt('/')
    const mobileNav = screen.getByRole('navigation', { name: 'Hauptnavigation mobil' })
    for (const name of ['Dashboard', 'Filme', 'Musik', 'Events', 'Einstellungen']) {
      expect(within(desktopNav()).getByRole('link', { name })).toBeDefined()
      expect(within(mobileNav).getByRole('link', { name })).toBeDefined()
    }
  })

  it('wechselt per Klick die Seite', () => {
    renderAt('/')
    fireEvent.click(within(desktopNav()).getByRole('link', { name: 'Filme' }))
    expect(heading().textContent).toBe('Filme')
    expect(within(desktopNav()).getByRole('link', { name: 'Filme' }).getAttribute('aria-current')).toBe('page')
    expect(within(desktopNav()).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull()
  })

  it('führt mit dem Suchfeld zur Suchseite', () => {
    renderAt('/musik')
    const input = screen.getByRole('searchbox', { name: 'Filme, Musik und Events suchen' })
    fireEvent.change(input, { target: { value: '  dune ' } })
    fireEvent.submit(screen.getByRole('search'))
    expect(heading().textContent).toBe('Suche')
    expect(screen.getByText(/Ergebnisse für «dune»/)).toBeDefined()
  })

  it('ignoriert eine leere Suche', () => {
    renderAt('/musik')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '   ' } })
    fireEvent.submit(screen.getByRole('search'))
    expect(heading().textContent).toBe('Musik')
  })

  it('übernimmt den Suchbegriff beim direkten Aufruf der Suchseite', () => {
    renderAt('/suche?q=coldplay')
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('coldplay')
  })

  it('zeigt bei unbekannten Adressen eine Hinweisseite mit Weg zurück', () => {
    renderAt('/gibt-es-nicht')
    expect(heading().textContent).toBe('Seite nicht gefunden')
    fireEvent.click(screen.getByRole('link', { name: 'Zum Dashboard' }))
    expect(heading().textContent).toBe('Dashboard')
  })
})
