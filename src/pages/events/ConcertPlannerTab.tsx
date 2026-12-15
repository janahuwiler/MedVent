import { CalendarCheck, Music } from 'lucide-react'
import { ListHeader } from '../../components/ListHeader.tsx'
import { PlannedItem } from '../../components/PlannedItem.tsx'
import { EmptyState, ErrorBanner, LoadingLine } from '../../components/StatusMessage.tsx'
import { useConcertPlans } from '../../hooks/useConcertPlans.ts'
import { useMembers } from '../../hooks/useMembers.ts'
import { formatEventDate } from '../../utils/format.ts'

// Register «Konzert-Planer» im Bereich Events

export function ConcertPlannerTab() {
  const { plans, error, join, remove } = useConcertPlans()
  const members = useMembers()

  return (
    <>
      <ListHeader
        title="Geplante Konzerte"
        hint="Gemeinsam für alle; mit «Bin dabei» kommst du mit"
        icon={CalendarCheck}
        colorClass="text-success"
        boxClass="border-success/20 bg-success/10"
        count={plans?.length}
        countLabel="geplant"
      />

      {error && (
        <div className="mb-4">
          <ErrorBanner>{error}</ErrorBanner>
        </div>
      )}
      {!plans && !error && <LoadingLine>Lade geplante Konzerte…</LoadingLine>}
      {plans?.length === 0 && (
        <EmptyState>Noch nichts geplant. Plane ein Konzert in «Veranstaltungen» oder «Favoriten» mit «Konzert planen».</EmptyState>
      )}

      <ul className="flex flex-col gap-2">
        {plans?.map(({ id, event, memberIds }) => (
          <PlannedItem
            key={id}
            icon={Music}
            title={event.title}
            details={`${[event.city, event.venue].filter(Boolean).join(' · ') || 'Ort offen'} · ${formatEventDate(event.date, event.time)}`}
            memberIds={memberIds}
            members={members}
            onJoin={(joined) => join(id, joined)}
            removeLabel={`Geplantes Konzert ${event.title} löschen`}
            removeQuestion={`Geplantes Konzert «${event.title}» wirklich löschen?`}
            onRemove={() => void remove(id)}
          />
        ))}
      </ul>
    </>
  )
}
