import type { StatusRequest, TicketResponse } from '@/api/generated/types.gen'
import type { Profile } from '@/features/auth/session'

type Status = StatusRequest['status']
const transitions: Record<Status, Status[]> = {
  OPEN: ['IN_PROGRESS'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED: ['CLOSED', 'OPEN'],
  CLOSED: ['OPEN'],
}

export function canManageTickets(role: Profile['role']) {
  return role === 'AGENT' || role === 'ADMIN'
}

export function ticketActions(
  profile: Profile,
  ticket: Pick<TicketResponse, 'createdBy' | 'status'>,
) {
  const staff = canManageTickets(profile.role)
  const owner =
    typeof ticket.createdBy === 'string' &&
    ticket.createdBy.toLowerCase() === profile.id.toLowerCase()
  const current = ticket.status
  return {
    canView: staff || owner,
    canEdit: staff || (owner && current === 'OPEN'),
    canDelete: profile.role === 'ADMIN',
    canManage: staff,
    self: profile.role === 'AGENT' ? profile.id : undefined,
    targets:
      staff && typeof current === 'string' && Object.hasOwn(transitions, current)
        ? transitions[current]
        : [],
  }
}
