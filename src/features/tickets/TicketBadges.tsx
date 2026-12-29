import { priorities, isPriority } from './priorities'
import type { TicketResponse } from '@/api/generated/types.gen'
import { Badge } from '@/components/ui/badge'
const statuses = { OPEN: 'Ouvert', IN_PROGRESS: 'En cours', RESOLVED: 'Résolu', CLOSED: 'Clôturé' }
export function TicketStatus({ status }: { status: TicketResponse['status'] }) {
  if (typeof status !== 'string' || !Object.hasOwn(statuses, status)) return 'Inconnu'
  return (
    <Badge tone={status === 'RESOLVED' ? 'success' : status === 'CLOSED' ? 'neutral' : 'info'}>
      {statuses[status]}
    </Badge>
  )
}
export function TicketPriority({ priority }: { priority: TicketResponse['priority'] }) {
  if (!isPriority(priority)) return 'Inconnue'
  return (
    <Badge tone={priority === 'CRITICAL' ? 'danger' : priority === 'HIGH' ? 'warning' : 'neutral'}>
      {priorities[priority]}
    </Badge>
  )
}
