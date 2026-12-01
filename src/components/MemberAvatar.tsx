import type { Member } from '../../shared/auth.ts'

// Runder Kreis mit dem Anfangsbuchstaben eines Mitglieds
// Die Farbe ergibt sich aus der ID: Jedes Mitglied hat immer dieselbe, auch nach dem Umbenennen.

const COLORS = ['bg-area-movies', 'bg-area-music', 'bg-area-events', 'bg-area-dashboard', 'bg-primary', 'bg-favorite']

const SIZES = { sm: 'size-7 text-xs', lg: 'size-20 text-3xl' }

function colorOf(id: string): string {
  let sum = 0
  for (const char of id) sum = (sum + char.charCodeAt(0)) % COLORS.length
  return COLORS[sum]
}

export function MemberAvatar({ member, size = 'sm' }: { member: Member; size?: keyof typeof SIZES }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-background ${SIZES[size]} ${colorOf(member.id)}`}
    >
      {member.name.charAt(0).toUpperCase()}
    </span>
  )
}
