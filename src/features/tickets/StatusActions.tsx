import type { TicketResponse } from '@/api/generated/types.gen'
import { Button } from '@/components/ui/button'
import { nextStatuses, type useTicketStatus } from './useTicketStatus'

const labels = {
  IN_PROGRESS: 'Passer en cours',
  RESOLVED: 'Marquer comme résolu',
  CLOSED: 'Clôturer le ticket',
  OPEN: 'Rouvrir le ticket',
}
export function StatusActions({
  current,
  change,
}: {
  current: TicketResponse['status']
  change: ReturnType<typeof useTicketStatus>
}) {
  const targets = nextStatuses(current)
  if (!targets.length) return null
  return (
    <div
      role="group"
      aria-label="Changer le statut"
      className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-7"
    >
      {targets.map((target) => (
        <Button
          key={target}
          type="button"
          variant={target === 'OPEN' && targets.length > 1 ? 'outline' : 'secondary'}
          disabled={change.pending}
          onClick={() => change.submit(target)}
        >
          {labels[target]}
        </Button>
      ))}
      {change.error && (
        <p className="text-sm text-destructive" role="alert">
          {change.error}
        </p>
      )}
      {(change.saving || change.success) && (
        <p role="status" className="text-sm">
          {change.saving ? 'Changement en cours…' : 'Statut mis à jour.'}
        </p>
      )}
    </div>
  )
}
