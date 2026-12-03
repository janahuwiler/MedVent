import type { Member } from '../../shared/auth.ts'
import { useApi } from './useApi.ts'
import { useSession } from './useSession.ts'

// Alle Mitglieder (für Abstimmung und Kino-Planer); das eigene Profil ist immer dabei,
// auch solange die Liste lädt oder wenn sie nicht geladen werden kann.

export function useMembers(): Member[] {
  const { member: me } = useSession()
  const state = useApi<{ results: Member[] }>('/api/members')
  const loaded = state.status === 'success' ? state.data.results : []
  return loaded.some((m) => m.id === me.id) ? loaded : [me, ...loaded]
}
