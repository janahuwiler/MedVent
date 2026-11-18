// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildGenreMap, normalizeItem, type TmdbRawItem } from './tmdb.js'

const genreMap = { 16: 'Animation', 28: 'Action' }

describe('buildGenreMap', () => {
  it('führt Film- und Serien-Genres zusammen', () => {
    expect(buildGenreMap([{ id: 16, name: 'Animation' }], [{ id: 10765, name: 'Sci-Fi & Fantasy' }])).toEqual({
      16: 'Animation',
      10765: 'Sci-Fi & Fantasy',
    })
  })
})

describe('normalizeItem', () => {
  it('mappt einen Film korrekt', () => {
    const raw: TmdbRawItem = {
      id: 10,
      media_type: 'movie',
      title: 'Inside Out 2',
      release_date: '2024-06-11',
      genre_ids: [16],
      vote_average: 7.87,
      overview: 'Riley wird älter.',
      poster_path: '/poster.jpg',
    }

    expect(normalizeItem(raw, genreMap)).toEqual({
      id: 10,
      title: 'Inside Out 2',
      type: 'film',
      year: '2024',
      genre: 'Animation',
      rating: 7.9,
      overview: 'Riley wird älter.',
      posterPath: '/poster.jpg',
    })
  })

  it('mappt eine Serie (name/first_air_date statt title/release_date)', () => {
    const raw: TmdbRawItem = { id: 20, media_type: 'tv', name: 'Silo', first_air_date: '2023-05-04', genre_ids: [28] }

    expect(normalizeItem(raw, genreMap)).toMatchObject({ type: 'serie', title: 'Silo', year: '2023', genre: 'Action' })
  })

  it('verwirft Personen-Treffer', () => {
    expect(normalizeItem({ id: 30, media_type: 'person', name: 'Jemand' }, genreMap)).toBeNull()
  })

  it('verwirft Einträge ohne Titel', () => {
    expect(normalizeItem({ id: 40, media_type: 'movie' }, genreMap)).toBeNull()
  })

  it('fällt auf Standardwerte zurück, wenn Felder fehlen', () => {
    expect(normalizeItem({ id: 50, media_type: 'movie', title: 'Ohne Details' }, genreMap)).toEqual({
      id: 50,
      title: 'Ohne Details',
      type: 'film',
      year: '–',
      genre: 'Unbekannt',
      rating: 0,
      overview: '',
      posterPath: null,
    })
  })

  it('rundet die Bewertung auf eine Nachkommastelle', () => {
    expect(normalizeItem({ id: 60, media_type: 'movie', title: 'X', vote_average: 6.666 }, genreMap)?.rating).toBe(6.7)
  })
})
