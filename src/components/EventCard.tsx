import { Calendar, Heart, MapPin } from 'lucide-react'
import type { TmEvent } from '../../shared/media.ts'
import { formatEventDate } from '../utils/format.ts'

// Karte für ein Event: Titel, Herz für Favoriten, Genre, Datum, Ort und Link zu den Tickets

type EventCardProps = {
  event: TmEvent
  /** gespeicherte Kopie: Der Ticketstatus kann veraltet sein und wird nicht angezeigt */
  isCopy?: boolean
  isFavorite?: boolean
  /** Favoriten werden geladen: Herz sichtbar, aber nicht klickbar */
  favoriteDisabled?: boolean
  /** ohne Angabe erscheint kein Herz, z. B. wenn die Datenbank nicht erreichbar ist */
  onToggleFavorite?: () => void
}

export function EventCard({
  event,
  isCopy = false,
  isFavorite = false,
  favoriteDisabled = false,
  onToggleFavorite,
}: EventCardProps) {
  const place = [event.city, event.venue].filter(Boolean).join(' · ')

  return (
    <article className="flex h-full min-h-40 flex-col justify-between rounded-xl border border-border bg-card p-4">
      <div>
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="text-sm leading-snug font-semibold">{event.title}</h2>
          {onToggleFavorite && (
            <button
              type="button"
              disabled={favoriteDisabled}
              aria-pressed={isFavorite}
              aria-label={`${event.title} merken`}
              onClick={onToggleFavorite}
              className={`-m-1.5 shrink-0 p-1.5 transition-colors enabled:hover:text-favorite ${
                isFavorite ? 'text-favorite' : 'text-muted-foreground'
              }`}
            >
              <Heart size={16} aria-hidden="true" className={isFavorite ? 'fill-current' : ''} />
            </button>
          )}
        </div>
        {event.genre && (
          <span className="mb-3 inline-block rounded bg-area-events/15 px-1.5 py-0.5 text-xs text-area-events">
            {event.genre}
          </span>
        )}
        <hr className="mb-3 border-border" />
      </div>

      <div>
        <p className="mb-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Calendar size={11} aria-hidden="true" />
          {formatEventDate(event.date, event.time)}
        </p>
        <p className="mb-4 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin size={11} aria-hidden="true" />
          {place || 'Ort offen'}
        </p>

        {event.url && (isCopy || event.ticketsAvailable) ? (
          <a
            href={event.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full rounded-md bg-primary/15 py-1.5 text-center text-xs font-medium text-primary hover:bg-primary/25"
          >
            {isCopy ? 'Zu Ticketmaster' : 'Tickets kaufen'}{' '}
            <span className="sr-only">für {event.title} (öffnet Ticketmaster in neuem Tab)</span>
          </a>
        ) : (
          <span className="block w-full rounded-md bg-muted py-1.5 text-center text-xs font-medium text-muted-foreground">
            {isCopy ? 'Kein Link verfügbar' : 'Zurzeit keine Tickets'}
          </span>
        )}
      </div>
    </article>
  )
}
