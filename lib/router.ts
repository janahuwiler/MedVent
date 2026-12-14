import { routeName } from './routeName.js'
import * as activities from './routes/activities.js'
import * as appointments from './routes/appointments.js'
import * as artistFavorites from './routes/artist-favorites.js'
import * as concertPlans from './routes/concert-plans.js'
import * as eventFavorites from './routes/event-favorites.js'
import * as health from './routes/health.js'
import * as members from './routes/members.js'
import * as movieVotes from './routes/movie-votes.js'
import * as movies from './routes/movies.js'
import * as session from './routes/session.js'
import * as spotify from './routes/spotify.js'
import * as spotifyAuth from './routes/spotify-auth.js'
import * as spotifyMe from './routes/spotify-me.js'
import * as ticketmaster from './routes/ticketmaster.js'
import * as tmdb from './routes/tmdb.js'
import * as tourRadar from './routes/tour-radar.js'

// Verteilt alle Anfragen an /api auf die Endpunkte in lib/routes/
//
// Der Hobby-Plan von Vercel erlaubt höchstens 12 Functions pro Deployment. Statt einer Function pro
// Endpunkt gibt es deshalb nur api/[route].ts, die hierhin weitergibt. Die Adressen bleiben gleich:
// /api/tmdb → lib/routes/tmdb.ts. Neuer Endpunkt = neue Datei in lib/routes/ und ein Eintrag unten.

export const METHODS = ['GET', 'POST', 'PUT', 'DELETE'] as const
type Method = (typeof METHODS)[number]
type Handler = (request: Request) => Promise<Response>
type Route = Partial<Record<Method, Handler>>

export const ROUTES: Record<string, Route> = {
  activities,
  appointments,
  'artist-favorites': artistFavorites,
  'concert-plans': concertPlans,
  'event-favorites': eventFavorites,
  health,
  members,
  'movie-votes': movieVotes,
  movies,
  session,
  spotify,
  'spotify-auth': spotifyAuth,
  'spotify-me': spotifyMe,
  ticketmaster,
  tmdb,
  'tour-radar': tourRadar,
}

function error(message: string, status: number, headers: Record<string, string> = {}): Response {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

export async function handleApi(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const name = routeName(url)
  const route = name && Object.hasOwn(ROUTES, name) ? ROUTES[name] : undefined
  if (!route) {
    console.warn('Unbekannter Endpunkt', url.pathname, [...url.searchParams.keys()])
    return error('Unbekannter Endpunkt', 404)
  }

  const handler = route[request.method as Method]
  if (!handler) {
    const allowed = METHODS.filter((method) => route[method]).join(', ')
    return error('Methode nicht erlaubt', 405, { Allow: allowed })
  }
  return handler(request)
}
