import { Calendar, MapPin } from 'lucide-react'
import type { TmEvent } from '../../shared/media.ts'
import { formatEventDate } from '../utils/format.ts'

// Karte für ein Event: Titel, Genre, Datum, Ort und Link zu den Tickets

export function EventCard({ event }: { event: TmEvent }) {
  const place = [event.city, event.venue].filter(Boolean).join(' · ')

  return (
    <article className="flex h-full min-h-40 flex-col justify-between rounded-xl border border-border bg-card p-4">
      <div>
        <h2 className="mb-2 text-sm leading-snug font-semibold">{event.title}</h2>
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

        {event.ticketsAvailable && event.url ? (
          <a
            href={event.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full rounded-md bg-primary/15 py-1.5 text-center text-xs font-medium text-primary hover:bg-primary/25"
          >
            Tickets kaufen <span className="sr-only">für {event.title} (öffnet Ticketmaster in neuem Tab)</span>
          </a>
        ) : (
          <span className="block w-full rounded-md bg-muted py-1.5 text-center text-xs font-medium text-muted-foreground">
            Zurzeit keine Tickets
          </span>
        )}
      </div>
    </article>
  )
}
