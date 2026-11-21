import { describe, expect, it } from 'vitest'
import {
  albumToSummary,
  artistToSummary,
  eventToSummary,
  type Movie,
  movieToSummary,
  trackToSummary,
} from './media.js'

const film: Movie = {
  id: 10,
  title: 'Inside Out 2',
  type: 'film',
  year: '2024',
  genre: 'Animation',
  rating: 7.9,
  overview: '',
  posterPath: '/p.jpg',
}

describe('MediaSummary', () => {
  it('macht aus einem Film eine Kurzform mit vollständiger Poster-URL', () => {
    expect(movieToSummary(film)).toEqual({
      kind: 'movie',
      source: 'tmdb',
      id: '10',
      title: 'Inside Out 2',
      subtitle: '2024',
      imageUrl: 'https://image.tmdb.org/t/p/w200/p.jpg',
    })
  })

  it('unterscheidet Serien von Filmen und kommt ohne Poster aus', () => {
    const s = movieToSummary({ ...film, type: 'serie', posterPath: null })
    expect(s.kind).toBe('series')
    expect(s.imageUrl).toBeNull()
  })

  it('setzt beim Event Ort und Stadt als Untertitel', () => {
    const s = eventToSummary({
      id: 'e1',
      title: 'Konzert',
      date: '2026-12-05',
      time: null,
      city: 'Zürich',
      venue: 'Hallenstadion',
      address: '',
      genre: 'Pop',
      ticketsAvailable: true,
      url: '',
      imageUrl: 'https://img/e1.jpg',
      description: '',
    })
    expect(s).toMatchObject({
      kind: 'event',
      source: 'ticketmaster',
      subtitle: 'Hallenstadion, Zürich',
      imageUrl: 'https://img/e1.jpg',
    })
  })

  it('lässt leere Ortsangaben weg', () => {
    const s = eventToSummary({
      id: 'e2',
      title: 'X',
      date: '',
      time: null,
      city: '',
      venue: 'Halle',
      address: '',
      genre: '',
      ticketsAvailable: false,
      url: '',
      imageUrl: null,
      description: '',
    })
    expect(s.subtitle).toBe('Halle')
  })

  it('mappt Song, Künstler und Album', () => {
    expect(trackToSummary({ id: 't', title: 'Song', artist: 'A, B', durationMs: 1, imageUrl: 'i' })).toMatchObject({
      kind: 'track',
      subtitle: 'A, B',
    })
    expect(artistToSummary({ id: 'a', name: 'Band', imageUrl: null, url: '' })).toMatchObject({
      kind: 'artist',
      title: 'Band',
    })
    expect(
      albumToSummary({
        id: 'al',
        title: 'Album',
        artist: 'Band',
        albumType: 'album',
        releaseDate: '2024',
        totalTracks: 10,
        imageUrl: 'cover',
        url: '',
      }),
    ).toEqual({ kind: 'album', source: 'spotify', id: 'al', title: 'Album', subtitle: 'Band', imageUrl: 'cover' })
  })
})
