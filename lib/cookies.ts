// Cookies lesen und setzen (Sitzung, Spotify-Verbindung)

/** Wert eines Cookies aus der Anfrage, null wenn nicht vorhanden */
export function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return decodeURIComponent(value.join('='))
  }
  return null
}

/**
 * Set-Cookie-Kopfzeile: HttpOnly (für JavaScript im Browser unsichtbar), nur an /api geschickt,
 * Secure ausser bei http (lokal mit vercel dev). maxAgeSeconds = 0 löscht das Cookie.
 */
export function cookieHeader(request: Request, name: string, value: string, maxAgeSeconds: number): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${name}=${encodeURIComponent(value)}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`
}
