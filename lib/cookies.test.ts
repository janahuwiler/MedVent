// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { cookieHeader, readCookie } from './cookies.js'

const request = (url: string, cookie?: string) => new Request(url, { headers: cookie ? { cookie } : {} })

describe('Cookies', () => {
  it('liest ein Cookie aus der Anfrage', () => {
    const req = request('https://x.test', 'a=1; spotify_refresh=ab%3Dc; b=2')
    expect(readCookie(req, 'spotify_refresh')).toBe('ab=c')
    expect(readCookie(req, 'fehlt')).toBeNull()
    expect(readCookie(request('https://x.test'), 'a')).toBeNull()
  })

  it('setzt ein geschütztes Cookie, Secure nur bei https', () => {
    expect(cookieHeader(request('https://x.test'), 'n', 'a b', 60)).toBe(
      'n=a%20b; Path=/api; HttpOnly; SameSite=Lax; Max-Age=60; Secure',
    )
    expect(cookieHeader(request('http://127.0.0.1:3000'), 'n', '', 0)).toBe('n=; Path=/api; HttpOnly; SameSite=Lax; Max-Age=0')
  })
})
