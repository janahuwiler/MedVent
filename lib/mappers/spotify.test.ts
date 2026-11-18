// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { normalizeArtist, normalizeTrack, type RawArtist, type RawTrack } from './spotify.js'

describe('normalizeTrack', () => {
  it('verbindet mehrere Künstler mit Komma', () => {
    const raw: RawTrack = {
      id: 't1',
      name: 'Song Titel',
      artists: [{ name: 'Artist A' }, { name: 'Artist B' }],
      duration_ms: 123_456,
      album: { images: [{ url: 'https://img/cover.jpg' }] },
    }

    expect(normalizeTrack(raw)).toEqual({
      id: 't1',
      title: 'Song Titel',
      artist: 'Artist A, Artist B',
      durationMs: 123_456,
      imageUrl: 'https://img/cover.jpg',
    })
  })

  it('liefert imageUrl null, wenn kein Album-Bild vorhanden ist', () => {
    const raw: RawTrack = { id: 't2', name: 'Ohne Cover', artists: [{ name: 'Solo' }], duration_ms: 1000 }
    expect(normalizeTrack(raw).imageUrl).toBeNull()
  })
})

describe('normalizeArtist', () => {
  it('mappt einen Künstler mit Bild', () => {
    const raw: RawArtist = { id: 'a1', name: 'Fat Papi', images: [{ url: 'https://img/artist.jpg' }] }
    expect(normalizeArtist(raw)).toEqual({ id: 'a1', name: 'Fat Papi', imageUrl: 'https://img/artist.jpg' })
  })

  it('liefert imageUrl null, wenn kein Bild vorhanden ist', () => {
    expect(normalizeArtist({ id: 'a2', name: 'Ohne Bild' }).imageUrl).toBeNull()
  })
})
