import { type FormEvent, type ReactNode, useState } from 'react'
import type { Member } from '../../shared/auth.ts'
import { apiSend } from '../api/apiGet.ts'
import { FormField, PinField } from '../components/FormField.tsx'
import { MemberAvatar } from '../components/MemberAvatar.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { ErrorBanner, LoadingLine } from '../components/StatusMessage.tsx'
import { useApi } from '../hooks/useApi.ts'
import { useSession } from '../hooks/useSession.ts'

// Einstellungen: eigenes Profil (PIN ändern, abmelden) und Mitglieder der Familie verwalten

const byName = (a: Member, b: Member) => a.name.localeCompare(b.name, 'de')

const BUTTON = 'rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white enabled:hover:bg-primary/90 disabled:opacity-60'
const SECONDARY = 'rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground hover:text-foreground'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6 rounded-xl border border-border bg-card p-5">
      <h2 className="mb-4 font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** Formular mit Rückmeldung: Fehler oder Erfolgsmeldung, Button während der Anfrage gesperrt */
function useForm(action: () => Promise<string | void>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      setDone((await action()) ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    } finally {
      setBusy(false)
    }
  }

  const feedback = (
    <>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {done && (
        <p role="status" className="text-sm text-area-events">
          {done}
        </p>
      )}
    </>
  )
  return { busy, submit: (e: FormEvent) => void submit(e), feedback }
}

function OwnProfile() {
  const { member, switchProfile, logout } = useSession()
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const { busy, submit, feedback } = useForm(async () => {
    await apiSend('PUT', '/api/members', { currentPin, newPin })
    setCurrentPin('')
    setNewPin('')
    return 'PIN geändert'
  })

  return (
    <Section title="Dein Profil">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <MemberAvatar member={member} />
        <span className="mr-auto font-medium">{member.name}</span>
        <button type="button" onClick={() => void switchProfile()} className={SECONDARY}>
          Profil wechseln
        </button>
        <button type="button" onClick={() => void logout()} className={SECONDARY}>
          Abmelden
        </button>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <PinField label="Bisheriger PIN" value={currentPin} onChange={setCurrentPin} required />
        <PinField label="Neuer PIN" value={newPin} onChange={setNewPin} required />
        <button type="submit" disabled={busy} className={BUTTON}>
          PIN ändern
        </button>
      </form>
      <div className="mt-3">{feedback}</div>
    </Section>
  )
}

function Members() {
  const { member: me } = useSession()
  const loaded = useApi<{ results: Member[] }>('/api/members')
  const [changed, setChanged] = useState<Member[] | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)
  const members = changed ?? (loaded.status === 'success' ? loaded.data.results : null)

  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const { busy, submit, feedback } = useForm(async () => {
    const added = await apiSend<Member>('POST', '/api/members', { name, pin })
    setChanged([...(members ?? []), added].sort(byName))
    setName('')
    setPin('')
    return `${added.name} hinzugefügt`
  })

  async function remove(member: Member) {
    if (!window.confirm(`${member.name} wirklich entfernen?`)) return
    setRemoveError(null)
    try {
      await apiSend('DELETE', `/api/members?id=${encodeURIComponent(member.id)}`)
      setChanged((members ?? []).filter((m) => m.id !== member.id))
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : 'Entfernen fehlgeschlagen')
    }
  }

  return (
    <Section title="Mitglieder">
      {loaded.status === 'loading' && <LoadingLine>Lade Mitglieder…</LoadingLine>}
      {loaded.status === 'error' && <ErrorBanner>Mitglieder konnten nicht geladen werden: {loaded.error}</ErrorBanner>}
      {removeError && <ErrorBanner>{removeError}</ErrorBanner>}

      {members && (
        <ul className="mb-5 divide-y divide-border">
          {members.map((member) => (
            <li key={member.id} className="flex items-center gap-3 py-2">
              <MemberAvatar member={member} />
              <span className="mr-auto text-sm">{member.name}</span>
              {member.id === me.id ? (
                <span className="text-xs text-muted-foreground">Du</span>
              ) : (
                <button
                  type="button"
                  onClick={() => void remove(member)}
                  aria-label={`${member.name} entfernen`}
                  className="text-xs text-muted-foreground hover:text-danger"
                >
                  Entfernen
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField label="Name" required maxLength={30} value={name} onChange={setName} className="sm:flex-1" />
        <PinField label="PIN (4 Ziffern)" value={pin} onChange={setPin} required />
        <button type="submit" disabled={busy} className={BUTTON}>
          Hinzufügen
        </button>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">Den PIN teilst du dem neuen Mitglied mit; es kann ihn danach selbst ändern.</p>
      <div className="mt-3">{feedback}</div>
    </Section>
  )
}

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Einstellungen">Dein Profil und die Mitglieder der Familie.</PageHeader>
      <div className="max-w-3xl">
        <OwnProfile />
        <Members />
      </div>
    </>
  )
}
