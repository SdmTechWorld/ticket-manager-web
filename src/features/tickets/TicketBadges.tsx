import { statuses, isStatus } from './statuses'
import { priorities, isPriority } from './priorities'
import type { TicketResponse } from '@/api/generated/types.gen'
import { Badge } from '@/components/ui/badge'
export function TicketStatus({ status }: { status: TicketResponse['status'] }) {
  if (!isStatus(status)) return 'Inconnu'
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
