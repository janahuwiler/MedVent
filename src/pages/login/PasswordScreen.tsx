import { type FormEvent, useState } from 'react'
import type { SessionInfo } from '../../../shared/auth.ts'
import { apiSend } from '../../api/apiGet.ts'
import { FormField } from '../../components/FormField.tsx'
import { ErrorBanner } from '../../components/StatusMessage.tsx'
import { AuthScreen, SubmitButton } from './AuthScreen.tsx'

// Schritt 1 der Anmeldung: gemeinsames Gruppen-Passwort der Familie

export function PasswordScreen({ onSuccess }: { onSuccess: (session: SessionInfo) => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onSuccess(await apiSend<SessionInfo>('POST', '/api/session', { password }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen')
      setBusy(false)
    }
  }

  return (
    <AuthScreen title="Willkommen">
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">Bitte das Passwort der Familie eingeben.</p>
        <FormField
          label="Passwort"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
          value={password}
          onChange={setPassword}
        />
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <SubmitButton busy={busy}>{busy ? 'Wird geprüft…' : 'Weiter'}</SubmitButton>
      </form>
    </AuthScreen>
  )
}
