import { Calendar, CalendarCheck, MapPin, UsersRound } from 'lucide-react'
import type { TmEvent } from '../../shared/media.ts'
import { formatEventDate } from '../utils/format.ts'
import { FavoriteButton } from './FavoriteButton.tsx'

// Karte für ein Event: Titel, Herz für Favoriten, Genre, Datum, Ort, Konzert planen und Link zu den Tickets

type EventCardProps = {
  event: TmEvent
  /** gespeicherte Kopie: Der Ticketstatus kann veraltet sein und wird nicht angezeigt */
  isCopy?: boolean
  isFavorite?: boolean
  /** Favoriten werden geladen: Herz sichtbar, aber nicht klickbar */
  favoriteDisabled?: boolean
  /** ohne Angabe erscheint kein Herz, z. B. wenn die Datenbank nicht erreichbar ist */
  onToggleFavorite?: () => void
  isPlanned?: boolean
  /** ohne Angabe erscheint kein Knopf zum Planen */
  onPlan?: () => void
}

export function EventCard({
  event,
  isCopy = false,
  isFavorite = false,
  favoriteDisabled = false,
  onToggleFavorite,
  isPlanned = false,
  onPlan,
}: EventCardProps) {
  const place = [event.city, event.venue].filter(Boolean).join(' · ')

  return (
    <article className="flex h-full min-h-40 flex-col justify-between rounded-xl border border-border bg-card p-4">
      <div>
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="text-sm leading-snug font-semibold">{event.title}</h2>
          {onToggleFavorite && (
            <FavoriteButton
              label={`${event.title} als Favorit speichern`}
              active={isFavorite}
              disabled={favoriteDisabled}
              onToggle={onToggleFavorite}
              className="-m-1.5"
            />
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

        {onPlan &&
          (isPlanned ? (
            <p className="mb-2 flex items-center justify-center gap-1 py-1.5 text-xs font-medium text-success">
              <CalendarCheck size={12} aria-hidden="true" /> Im Konzert-Planer
            </p>
          ) : (
            <button
              type="button"
              onClick={onPlan}
              className="mb-2 flex w-full items-center justify-center gap-1 rounded-md bg-success/15 py-1.5 text-xs font-medium text-success hover:bg-success/25"
            >
              <UsersRound size={12} aria-hidden="true" /> Konzert planen{' '}
              <span className="sr-only">für {event.title}</span>
            </button>
          ))}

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
