import { ArrowLeft } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import type { Member, SessionInfo } from '../../../shared/auth.ts'
import { apiSend } from '../../api/apiGet.ts'
import { FormField, PinField } from '../../components/FormField.tsx'
import { MemberAvatar } from '../../components/MemberAvatar.tsx'
import { ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useApi } from '../../hooks/useApi.ts'
import { AuthScreen, SubmitButton } from './AuthScreen.tsx'

// Schritt 2 der Anmeldung: «Wer bist du?» und persönlicher PIN
// Gibt es noch kein Mitglied, wird hier das erste Profil angelegt.

type ProfileScreenProps = {
  onSelected: (session: SessionInfo) => void
  onLogout: () => void
}

const selectProfile = (memberId: string, pin: string) =>
  apiSend<SessionInfo>('PUT', '/api/session', { memberId, pin })

/** Formular-Ablauf: Fehler anzeigen, Button während der Anfrage sperren */
function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen')
      setBusy(false)
    }
  }
  return { busy, error, submit: (e: FormEvent) => void submit(e) }
}

function PinForm({ member, onSelected, onBack }: { member: Member; onSelected: ProfileScreenProps['onSelected']; onBack: () => void }) {
  const [pin, setPin] = useState('')
  const { busy, error, submit } = useSubmit(async () => onSelected(await selectProfile(member.id, pin)))

  return (
    <form onSubmit={submit} className="flex flex-col items-center gap-4">
      <MemberAvatar member={member} size="lg" />
      <p className="font-medium">Hallo {member.name}</p>
      <PinField label="Dein PIN" value={pin} onChange={setPin} required autoFocus className="w-40" />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <SubmitButton busy={busy}>{busy ? 'Wird geprüft…' : 'Anmelden'}</SubmitButton>
      <button type="button" onClick={onBack} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft size={14} aria-hidden="true" /> Anderes Profil
      </button>
    </form>
  )
}

function FirstProfileForm({ onSelected }: { onSelected: ProfileScreenProps['onSelected'] }) {
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const { busy, error, submit } = useSubmit(async () => {
    const member = await apiSend<Member>('POST', '/api/members', { name, pin })
    onSelected(await selectProfile(member.id, pin))
  })

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Noch gibt es kein Profil. Lege dein eigenes an; weitere Mitglieder fügst du danach unter «Einstellungen» hinzu.
      </p>
      <FormField label="Name" required maxLength={30} autoComplete="given-name" value={name} onChange={setName} />
      <PinField label="PIN (4 Ziffern)" value={pin} onChange={setPin} required />
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <SubmitButton busy={busy}>{busy ? 'Wird angelegt…' : 'Profil anlegen'}</SubmitButton>
    </form>
  )
}

export function ProfileScreen({ onSelected, onLogout }: ProfileScreenProps) {
  const members = useApi<{ results: Member[] }>('/api/members')
  const [selected, setSelected] = useState<Member | null>(null)

  const firstProfile = members.status === 'success' && members.data.results.length === 0

  return (
    <AuthScreen title={selected ? 'PIN eingeben' : firstProfile ? 'Erstes Profil anlegen' : 'Wer bist du?'}>
      {members.status === 'loading' && <LoadingLine>Lade Profile…</LoadingLine>}
      {members.status === 'error' && <ErrorBanner>Profile konnten nicht geladen werden: {members.error}</ErrorBanner>}

      {selected ? (
        <PinForm member={selected} onSelected={onSelected} onBack={() => setSelected(null)} />
      ) : firstProfile ? (
        <FirstProfileForm onSelected={onSelected} />
      ) : (
        members.status === 'success' && (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {members.data.results.map((member) => (
              <li key={member.id}>
                <button
                  type="button"
                  onClick={() => setSelected(member)}
                  className="flex w-full flex-col items-center gap-2 rounded-lg p-3 hover:bg-muted"
                >
                  <MemberAvatar member={member} size="lg" />
                  <span className="text-sm">{member.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}

      <button type="button" onClick={onLogout} className="mt-8 w-full text-center text-xs text-muted-foreground hover:text-foreground">
        Abmelden
      </button>
    </AuthScreen>
  )
}
