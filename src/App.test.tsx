import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

describe('App', () => {
  it('zeigt den App-Namen als Überschrift', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'MedVent' })).toBeDefined()
  })
})
