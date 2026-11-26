// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearToken,
  getAlbum,
  getArtist,
  newReleases,
  normalizeAlbum,
  normalizeAlbumDetail,
  normalizeArtist,
  normalizeTrack,
  type RawArtist,
  type RawTrack,
  searchMusic,
} from './spotify.js'

// ---------------------------------------------------------------------------
// 1. Mapping
// ---------------------------------------------------------------------------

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
  it('mappt einen Künstler mit Bild und Link', () => {
    const raw: RawArtist = {
      id: 'a1',
      name: 'Fat Papi',
      images: [{ url: 'https://img/artist.jpg' }],
      external_urls: { spotify: 'https://open.spotify.com/artist/a1' },
    }
    expect(normalizeArtist(raw)).toEqual({
      id: 'a1',
      name: 'Fat Papi',
      imageUrl: 'https://img/artist.jpg',
      url: 'https://open.spotify.com/artist/a1',
    })
  })

  it('fällt ohne Bild und Link auf Standardwerte zurück', () => {
    expect(normalizeArtist({ id: 'a2', name: 'Ohne Bild' })).toMatchObject({ imageUrl: null, url: '' })
  })
})

describe('normalizeAlbum', () => {
  it('mappt ein Album', () => {
    expect(
      normalizeAlbum({
        id: 'al1',
        name: 'Bad Blood',
        album_type: 'album',
        artists: [{ name: 'Bastille' }],
        release_date: '2013-03-04',
        total_tracks: 13,
        images: [{ url: 'https://img/640.jpg' }, { url: 'https://img/300.jpg' }],
        external_urls: { spotify: 'https://open.spotify.com/album/al1' },
      }),
    ).toEqual({
      id: 'al1',
      title: 'Bad Blood',
      artist: 'Bastille',
      albumType: 'album',
      releaseDate: '2013-03-04',
      totalTracks: 13,
      imageUrl: 'https://img/640.jpg',
      url: 'https://open.spotify.com/album/al1',
    })
  })

  it('fällt auf Standardwerte zurück und erkennt nur bekannte Album-Typen', () => {
    expect(normalizeAlbum({ id: 'al2', name: 'Minimal', album_type: 'appears_on' })).toEqual({
      id: 'al2',
      title: 'Minimal',
      artist: '',
      albumType: 'album',
      releaseDate: '',
      totalTracks: 0,
      imageUrl: null,
      url: '',
    })
    expect(normalizeAlbum({ id: 'al3', name: 'S', album_type: 'single' }).albumType).toBe('single')
  })

  it('gibt den Titeln der Detailansicht das Album-Cover', () => {
    const detail = normalizeAlbumDetail({
      id: 'al1',
      name: 'Album',
      images: [{ url: 'https://img/cover.jpg' }],
      tracks: { items: [{ id: 't1', name: 'Eins', artists: [{ name: 'A' }], duration_ms: 1000 }] },
    })
    expect(detail.tracks).toEqual([
      { id: 't1', title: 'Eins', artist: 'A', durationMs: 1000, imageUrl: 'https://img/cover.jpg' },
    ])
    expect(normalizeAlbumDetail({ id: 'al2', name: 'Ohne Titel' }).tracks).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// 2. Abruf (Spotify simuliert, kein Netzwerk)
// ---------------------------------------------------------------------------

type Call = { url: URL; init: RequestInit }
let calls: Call[] = []
let tokenCounter = 0

/** Token-Endpunkt liefert fortlaufende Tokens; API-Antworten je nach Pfad oder als Funktion */
function fakeSpotify(routes: Record<string, unknown | ((call: Call) => Response)>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: URL, init: RequestInit = {}) => {
      const call = { url, init }
      calls.push(call)
      if (url.hostname === 'accounts.spotify.com') {
        tokenCounter += 1
        return Response.json({ access_token: `token-${tokenCounter}`, token_type: 'Bearer', expires_in: 3600 })
      }
      const route = routes[url.pathname.replace('/v1', '')]
      if (typeof route === 'function') return (route as (c: Call) => Response)(call)
      return route ? Response.json(route) : new Response('not found', { status: 404 })
    }),
  )
}

const apiCalls = () => calls.filter((c) => c.url.hostname === 'api.spotify.com')
const tokenCalls = () => calls.filter((c) => c.url.hostname === 'accounts.spotify.com')
const authOf = (c: Call) => new Headers(c.init.headers).get('Authorization')

describe('Spotify-Abruf', () => {
  beforeEach(() => {
    calls = []
    tokenCounter = 0
    clearToken()
    vi.stubEnv('SPOTIFY_CLIENT_ID', 'id')
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', 'secret')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.useRealTimers()
  })

  it('holt das Token per Client Credentials und sucht Künstler und Alben in der Schweiz', async () => {
    fakeSpotify({
      '/search': {
        artists: { items: [{ id: 'a1', name: 'Bastille' }] },
        albums: { items: [{ id: 'al1', name: 'Bad Blood', artists: [{ name: 'Bastille' }] }] },
      },
    })

    const result = await searchMusic('bastille')

    expect(result.artists).toMatchObject([{ id: 'a1', name: 'Bastille' }])
    expect(result.albums).toMatchObject([{ id: 'al1', title: 'Bad Blood', artist: 'Bastille' }])

    const [tokenCall] = tokenCalls()
    expect(tokenCall.init.method).toBe('POST')
    expect(authOf(tokenCall)).toBe(`Basic ${Buffer.from('id:secret').toString('base64')}`)
    expect(String(tokenCall.init.body)).toBe('grant_type=client_credentials')

    const [search] = apiCalls()
    expect(authOf(search)).toBe('Bearer token-1')
    expect(Object.fromEntries(search.url.searchParams)).toEqual({
      q: 'bastille',
      type: 'artist,album',
      market: 'CH',
      limit: '10',
    })
  })

  it('verwendet das Token wieder und erneuert es erst kurz vor Ablauf', async () => {
    vi.useFakeTimers()
    fakeSpotify({ '/search': {} })

    await searchMusic('a')
    await searchMusic('b')
    expect(tokenCalls()).toHaveLength(1)

    vi.advanceTimersByTime(59 * 60 * 1000) // 59 min: innerhalb der Reserve von 1 min
    await searchMusic('c')
    expect(tokenCalls()).toHaveLength(2)
    expect(authOf(apiCalls().at(-1)!)).toBe('Bearer token-2')
  })

  it('verwirft ein abgelehntes Token (401) und holt beim nächsten Aufruf ein neues', async () => {
    let first = true
    fakeSpotify({
      '/search': () => {
        if (first) {
          first = false
          return new Response('unauthorized', { status: 401 })
        }
        return Response.json({})
      },
    })

    await expect(searchMusic('a')).rejects.toMatchObject({ source: 'spotify', status: 401 })
    await searchMusic('a')
    expect(tokenCalls()).toHaveLength(2)
  })

  it('liefert neue Releases über den Suchfilter tag:new', async () => {
    fakeSpotify({ '/search': { albums: { items: [{ id: 'n1', name: 'Neu' }] } } })
    expect(await newReleases()).toMatchObject([{ id: 'n1', title: 'Neu' }])
    expect(apiCalls()[0].url.searchParams.get('q')).toBe('tag:new')
    expect(apiCalls()[0].url.searchParams.get('type')).toBe('album')
  })

  it('lädt ein Album mit Titelliste und meldet unbekannte IDs als 404', async () => {
    fakeSpotify({ '/albums/al1': { id: 'al1', name: 'Album', tracks: { items: [] } } })
    expect(await getAlbum('al1')).toMatchObject({ id: 'al1', tracks: [] })
    await expect(getAlbum('unbekannt')).rejects.toMatchObject({ source: 'spotify', status: 404 })
  })

  it('lädt einen Künstler und meldet unbekannte IDs als 404', async () => {
    fakeSpotify({ '/artists/a1': { id: 'a1', name: 'Coldplay', external_urls: { spotify: 'https://open.spotify.com/artist/a1' } } })
    expect(await getArtist('a1')).toEqual({ id: 'a1', name: 'Coldplay', imageUrl: null, url: 'https://open.spotify.com/artist/a1' })
    await expect(getArtist('unbekannt')).rejects.toMatchObject({ source: 'spotify', status: 404 })
  })

  it('liefert leere Listen, wenn Spotify keine Treffer meldet', async () => {
    fakeSpotify({ '/search': {} })
    expect(await searchMusic('xyz')).toEqual({ artists: [], albums: [] })
    expect(await newReleases()).toEqual([])
  })

  it('meldet fehlende Zugangsdaten verständlich', async () => {
    vi.stubEnv('SPOTIFY_CLIENT_SECRET', '')
    await expect(searchMusic('x')).rejects.toThrow('SPOTIFY_CLIENT_SECRET fehlt')
  })
})
