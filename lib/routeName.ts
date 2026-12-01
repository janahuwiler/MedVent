// Name des Endpunkts einer Anfrage an /api, z. B. "tmdb" für /api/tmdb?q=dune
//
// Alle Endpunkte laufen in einer einzigen Vercel Function (api/[route].ts), wegen der Grenze
// von 12 Functions im Hobby-Plan. Vercel leitet /api/tmdb intern an /api/[route]?route=tmdb weiter.
// Router und Middleware ermitteln den Namen hier gemeinsam, damit beide immer denselben Endpunkt
// meinen – egal, ob sie die ursprüngliche oder die weitergeleitete Adresse sehen.

const NAME_PATTERN = /^[a-z][a-z-]*$/
const ROUTE_FILE = '[route]'
const ROUTE_PARAM = 'route'

/** Name des Endpunkts; null bei ungültiger Adresse */
export function routeName(url: URL): string | null {
  let segment: string
  try {
    segment = decodeURIComponent(url.pathname.replace(/^\/api\//, '').replace(/\/$/, ''))
  } catch {
    return null
  }

  const params = url.searchParams.getAll(ROUTE_PARAM)
  let name: string
  if (segment === ROUTE_FILE) {
    // weitergeleitete Adresse: genau ein Name, sonst hat jemand einen zweiten eingeschleust
    if (params.length !== 1) return null
    name = params[0]
  } else {
    // ursprüngliche Adresse; Vercel hängt dort ?route=<name> an. Ein abweichender Name wäre
    // eingeschleust und könnte Router und Middleware uneinig machen.
    if (params.some((param) => param !== segment)) return null
    name = segment
  }
  return NAME_PATTERN.test(name) ? name : null
}
