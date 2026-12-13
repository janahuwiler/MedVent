import { createContext, useContext } from 'react'
import type { Member } from '../../shared/auth.ts'

// Angemeldetes Profil für die ganze App
// Bereitgestellt von SessionGate, sobald gemeinsames Passwort und PIN stimmen.

export type SessionValue = {
  member: Member
  /** zurück zu «Wer bist du?», der Zugang bleibt */
  switchProfile: () => Promise<void>
  /** ganz abmelden, beim nächsten Öffnen ist das gemeinsame Passwort wieder nötig */
  logout: () => Promise<void>
}

export const SessionContext = createContext<SessionValue | null>(null)

export function useSession(): SessionValue {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession nur innerhalb von SessionGate verwenden')
  return session
}
