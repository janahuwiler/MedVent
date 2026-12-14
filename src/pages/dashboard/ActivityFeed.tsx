import { BookmarkPlus, CalendarCheck, CalendarHeart, Heart, History, type LucideIcon, MicVocal, ThumbsDown, ThumbsUp, Ticket } from 'lucide-react'
import { useState } from 'react'
import type { Member } from '../../../shared/auth.ts'
import type { Activity, ActivityType } from '../../../shared/media.ts'
import { useApi } from '../../hooks/useApi.ts'
import { formatRelativeTime } from '../../utils/format.ts'
import { Panel, PanelNote } from './DashboardParts.tsx'

// «Letzte Aktivitäten» auf dem Dashboard: gemeinsame Aktionen aller und die eigenen Favoriten

/** Icon und Farbe pro Art; Klassen ausgeschrieben, damit Tailwind sie findet */
const STYLE: Record<ActivityType, { icon: LucideIcon; className: string }> = {
  movie_favorite: { icon: Heart, className: 'bg-favorite/15 text-favorite' },
  movie_watchlist: { icon: BookmarkPlus, className: 'bg-area-movies/15 text-area-movies' },
  movie_vote_up: { icon: ThumbsUp, className: 'bg-success/15 text-success' },
  movie_vote_down: { icon: ThumbsDown, className: 'bg-danger/15 text-danger' },
  appointment_created: { icon: Ticket, className: 'bg-success/15 text-success' },
  concert_planned: { icon: CalendarCheck, className: 'bg-success/15 text-success' },
  event_favorite: { icon: CalendarHeart, className: 'bg-area-events/15 text-area-events' },
  artist_favorite: { icon: MicVocal, className: 'bg-area-music/15 text-area-music' },
}

export function ActivityFeed({ members }: { members: Member[] }) {
  const state = useApi<{ results: Activity[] }>('/api/activities')
  // Bezugszeitpunkt für «vor … Minuten»; einmal beim Öffnen bestimmt
  const [now] = useState(() => Date.now())
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name ?? 'Jemand'

  return (
    <Panel title="Letzte Aktivitäten" icon={History} tone="dashboard">
      {state.status === 'error' && <PanelNote>Zurzeit nicht verfügbar.</PanelNote>}
      {(state.status === 'loading' || state.status === 'idle') && <PanelNote>Lädt…</PanelNote>}
      {state.status === 'success' && state.data.results.length === 0 && <PanelNote>Noch keine Aktivitäten.</PanelNote>}
      {state.status === 'success' && state.data.results.length > 0 && (
        <ul>
          {state.data.results.map((activity) => {
            const { icon: Icon, className } = STYLE[activity.type] ?? STYLE.movie_watchlist
            return (
              <li key={activity.id} className="flex items-center gap-3 border-t border-border px-4 py-2.5 first:border-t-0">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${className}`}>
                  <Icon size={12} aria-hidden="true" />
                </span>
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-semibold">{nameOf(activity.memberId)}</span> {activity.text}
                </p>
                <time dateTime={activity.createdAt} className="shrink-0 text-xs text-muted-foreground">
                  {formatRelativeTime(activity.createdAt, now)}
                </time>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
