import { ChevronDown, ChevronUp, Clapperboard, PlusCircle, Star, Ticket, UserPlus, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import type { Member } from '../../../shared/auth.ts'
import { type Appointment, type Movie, TMDB_POSTER_BASE } from '../../../shared/media.ts'
import { CoverImage } from '../../components/CoverImage.tsx'
import { FormField } from '../../components/FormField.tsx'
import { SearchField } from '../../components/SearchField.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { useAppointments } from '../../hooks/useAppointments.ts'
import { useMembers } from '../../hooks/useMembers.ts'
import { useSession } from '../../hooks/useSession.ts'

// Register «Kino-Planer» im Bereich Filme
//
//   Geplante Kinobesuche   gemeinsam für alle, ab heute, der nächste zuerst
//   Jetzt im Kino          aktuelle Filme in der Schweiz (TMDB), nach Titel durchsuchbar;
//                          pro Film einen Besuch planen
//
// Kino und Uhrzeit sind frei, weil es keine kostenlose API für Spielzeiten pro Kino gibt.

const SECTION_TITLE = 'mb-3 text-xs font-semibold tracking-widest text-muted-foreground uppercase'

/** 2026-08-10 → 10.08.2026 */
const formatDate = (date: string) => date.split('-').reverse().join('.')

function PlannedVisit({ appointment, members }: { appointment: Appointment; members: Member[] }) {
  const { member: me } = useSession()
  const { remove, join } = useAppointments()
  const names = appointment.memberIds.flatMap((id) => members.find((m) => m.id === id)?.name ?? [])
  const joined = appointment.memberIds.includes(me.id)
  const [saving, setSaving] = useState(false)

  async function toggleJoined() {
    setSaving(true)
    await join(appointment.id, !joined)
    setSaving(false)
  }

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-success/20 bg-success/10 px-4 py-3">
      <Ticket size={16} aria-hidden="true" className="shrink-0 text-success" />
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold">{appointment.movieTitle}</h3>
        <p className="text-xs text-muted-foreground">
          {appointment.cinema} · {formatDate(appointment.date)} · {appointment.time} Uhr
        </p>
      </div>
      <ul aria-label="Wer kommt mit" className="flex flex-wrap justify-end gap-1">
        {names.map((name) => (
          <li key={name} className="rounded-full bg-success/15 px-2 py-0.5 text-xs text-success">
            {name}
          </li>
        ))}
      </ul>
      <button
        type="button"
        aria-pressed={joined}
        disabled={saving}
        onClick={() => void toggleJoined()}
        className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-40 ${
          joined ? 'bg-muted text-muted-foreground hover:text-foreground' : 'bg-success text-background hover:opacity-90'
        }`}
      >
        {joined ? (
          'Doch nicht'
        ) : (
          <>
            <UserPlus size={12} aria-hidden="true" /> Bin dabei
          </>
        )}
      </button>
      <button
        type="button"
        aria-label={`Kinobesuch ${appointment.movieTitle} am ${formatDate(appointment.date)} löschen`}
        onClick={() => {
          if (window.confirm(`Kinobesuch «${appointment.movieTitle}» wirklich löschen?`)) void remove(appointment.id)
        }}
        className="-m-1 p-1 text-muted-foreground transition-colors hover:text-foreground"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </li>
  )
}

function PlanForm({ movie, members, onDone }: { movie: Movie; members: Member[]; onDone: () => void }) {
  const { member: me } = useSession()
  const { add } = useAppointments()
  const [cinema, setCinema] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  // wer plant, kommt meistens selbst mit
  const [memberIds, setMemberIds] = useState<string[]>([me.id])
  const [saving, setSaving] = useState(false)
  // frühestes Datum; einmal beim Öffnen bestimmt
  const [today] = useState(() => new Date().toLocaleDateString('sv-SE'))
  const complete = cinema.trim() !== '' && date !== '' && time !== '' && memberIds.length > 0

  const toggleMember = (id: string) =>
    setMemberIds((current) => (current.includes(id) ? current.filter((m) => m !== id) : [...current, id]))

  async function save(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    const saved = await add({ tmdbId: movie.id, cinema: cinema.trim(), date, time, memberIds })
    setSaving(false)
    if (saved) onDone()
  }

  return (
    <form onSubmit={(e) => void save(e)} className="border-t border-border bg-area-movies/5 px-4 py-4">
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <FormField label="Kino" value={cinema} onChange={setCinema} placeholder="z. B. Cineplex Zürich" maxLength={60} required />
        <FormField label="Datum" type="date" value={date} onChange={setDate} min={today} required />
        <FormField label="Uhrzeit" type="time" value={time} onChange={setTime} required />
        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="mb-1 text-muted-foreground">Wer kommt mit?</legend>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const selected = memberIds.includes(m.id)
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleMember(m.id)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? 'border-success bg-success/20 text-success'
                      : 'border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {m.name}
                </button>
              )
            })}
          </div>
        </fieldset>
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!complete || saving}
          className="flex items-center gap-2 rounded-lg bg-success px-4 py-2 text-xs font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <PlusCircle size={13} aria-hidden="true" /> Termin speichern
        </button>
        <button
          type="button"
          onClick={onDone}
          className="rounded-lg bg-muted px-4 py-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          Abbrechen
        </button>
      </div>
    </form>
  )
}

function NowPlaying({ movie, open, onToggle, members }: { movie: Movie; open: boolean; onToggle: () => void; members: Member[] }) {
  const Chevron = open ? ChevronUp : ChevronDown

  return (
    <li className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center gap-3 px-4 py-3">
        <CoverImage
          src={movie.posterPath ? TMDB_POSTER_BASE + movie.posterPath : null}
          icon={Clapperboard}
          className="h-[60px] w-[44px] rounded-lg border border-area-movies/30 bg-area-movies/10"
          iconClassName="text-area-movies"
          iconSize={16}
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">{movie.title}</h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
            {movie.genre && <span className="text-muted-foreground">{movie.genre}</span>}
            {movie.rating > 0 && (
              <span className="flex items-center gap-0.5 text-amber-400">
                <Star size={10} aria-hidden="true" className="fill-current" />
                <span className="sr-only">Bewertung</span>
                {movie.rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex shrink-0 items-center gap-1 rounded-lg bg-area-movies/15 px-3 py-1.5 text-xs font-medium text-area-movies transition-colors hover:bg-area-movies/25"
        >
          {open ? 'Schliessen' : 'Termin planen'}
          <span className="sr-only"> für {movie.title}</span>
          <Chevron size={12} aria-hidden="true" />
        </button>
      </div>
      {open && <PlanForm movie={movie} members={members} onDone={onToggle} />}
    </li>
  )
}

export function CinemaTab() {
  const state = useApi<{ results: Movie[] }>('/api/tmdb?list=now-playing')
  const { appointments } = useAppointments()
  const members = useMembers()
  // nur ein Formular auf einmal offen
  const [openId, setOpenId] = useState<number | null>(null)
  const [query, setQuery] = useState('')

  // die ganze Liste ist geladen: die Suche filtert sie ohne weitere Anfrage
  const movies = state.status === 'success' ? state.data.results : []
  const term = query.trim().toLowerCase()
  const matches = movies.filter((movie) => movie.title.toLowerCase().includes(term))

  return (
    <>
      {appointments && appointments.length > 0 && (
        <section className="mb-6">
          <h2 className={SECTION_TITLE}>Geplante Kinobesuche</h2>
          <ul className="flex flex-col gap-2">
            {appointments.map((appointment) => (
              <PlannedVisit key={appointment.id} appointment={appointment} members={members} />
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className={SECTION_TITLE}>Jetzt im Kino</h2>
        <p className="mb-4 text-xs text-muted-foreground">
          Kino und Uhrzeit sind frei, weil es keine kostenlose öffentliche API für Spielzeiten pro Kino gibt
        </p>

        {state.status === 'loading' && <LoadingLine>Lade aktuelle Kinofilme von TMDB…</LoadingLine>}
        {state.status === 'error' && <ErrorBanner>{state.error}</ErrorBanner>}
        {state.status === 'success' && movies.length === 0 && (
          <EmptyState>Keine aktuellen Kinofilme gefunden.</EmptyState>
        )}

        {movies.length > 0 && (
          <SearchField
            label="Kinofilm suchen"
            placeholder="Kinofilm suchen…"
            value={query}
            onChange={setQuery}
            className="mb-4"
          />
        )}
        {movies.length > 0 && matches.length === 0 && (
          <EmptyState>Kein aktueller Kinofilm zu «{query.trim()}» gefunden.</EmptyState>
        )}

        {matches.length > 0 && (
          <ul className="flex flex-col gap-3">
            {matches.map((movie) => (
              <NowPlaying
                key={movie.id}
                movie={movie}
                members={members}
                open={openId === movie.id}
                onToggle={() => setOpenId((current) => (current === movie.id ? null : movie.id))}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
