import { type LucideIcon, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import type { Member } from '../../shared/auth.ts'
import { useSession } from '../hooks/useSession.ts'

// Geplanter Termin (Kinobesuch oder Konzert)

type PlannedItemProps = {
  icon: LucideIcon
  title: string
  /** z. B. «Kino · Datum · Uhrzeit» */
  details: string
  memberIds: string[]
  members: Member[]
  onJoin: (joined: boolean) => Promise<void>
  removeLabel: string
  removeQuestion: string
  onRemove: () => void
}

export function PlannedItem({ icon: Icon, title, details, memberIds, members, onJoin, removeLabel, removeQuestion, onRemove }: PlannedItemProps) {
  const { member: me } = useSession()
  const names = memberIds.flatMap((id) => members.find((m) => m.id === id)?.name ?? [])
  const joined = memberIds.includes(me.id)
  const [saving, setSaving] = useState(false)

  async function toggleJoined() {
    setSaving(true)
    await onJoin(!joined)
    setSaving(false)
  }

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-success/20 bg-success/10 px-4 py-3">
      <Icon size={16} aria-hidden="true" className="shrink-0 text-success" />
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{details}</p>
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
        aria-label={removeLabel}
        onClick={() => {
          if (window.confirm(removeQuestion)) onRemove()
        }}
        className="-m-1 p-1 text-muted-foreground transition-colors hover:text-foreground"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </li>
  )
}
