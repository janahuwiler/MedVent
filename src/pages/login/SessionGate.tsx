import { type ReactNode, useCallback, useEffect, useState } from 'react'
import type { SessionInfo } from '../../../shared/auth.ts'
import { apiGet, apiSend, UNAUTHORIZED_EVENT } from '../../api/apiGet.ts'
import { ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { SessionContext } from '../../hooks/useSession.ts'
import { PasswordScreen } from './PasswordScreen.tsx'
import { ProfileScreen } from './ProfileScreen.tsx'

// Zeigt die App erst nach der Anmeldung:
//   kein Zugang     → gemeinsames Passwort
//   kein Profil     → «Wer bist du?» und PIN
//   beides vorhanden → die App, mit dem Profil im SessionContext

export function SessionGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** Zählt hoch, wenn der Stand neu geladen werden soll */
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    apiGet<SessionInfo>('/api/session')
      .then((info) => {
        setSession(info)
        setError(null)
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Anmeldung nicht erreichbar'))
  }, [reloads])

  // Lehnt die API eine Anfrage ab (z. B. Sitzung abgelaufen), Stand neu laden → Login erscheint
  useEffect(() => {
    const reload = () => setReloads((n) => n + 1)
    window.addEventListener(UNAUTHORIZED_EVENT, reload)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, reload)
  }, [])

  const leave = useCallback(async (all: boolean) => {
    setSession(await apiSend<SessionInfo>('DELETE', all ? '/api/session?scope=all' : '/api/session'))
  }, [])

  if (error) {
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <ErrorBanner>Anmeldung nicht möglich: {error}</ErrorBanner>
      </main>
    )
  }
  if (!session) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <LoadingLine>MedVent wird geladen…</LoadingLine>
      </main>
    )
  }
  if (!session.access) return <PasswordScreen onSuccess={setSession} />
  if (!session.member) return <ProfileScreen onSelected={setSession} onLogout={() => void leave(true)} />

  return (
    <SessionContext
      value={{ member: session.member, switchProfile: () => leave(false), logout: () => leave(true) }}
    >
      {children}
    </SessionContext>
  )
}
