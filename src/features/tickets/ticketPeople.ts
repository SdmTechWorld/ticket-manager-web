import type { TicketResponse } from '@/api/generated/types.gen'

function person(id: string, name: string | null, userId: string) {
  if (typeof id === 'string' && id.toLowerCase() === userId.toLowerCase()) return 'Vous'
  return (typeof name === 'string' && name.trim()) || 'Non renseigné'
}

export function creator(ticket: TicketResponse, userId: string) {
  return person(ticket.createdBy, ticket.createdByName, userId)
}

export function assignee(ticket: TicketResponse, userId: string) {
  return ticket.assignedTo === null
    ? 'Non affecté'
    : person(ticket.assignedTo, ticket.assignedToName, userId)
}
