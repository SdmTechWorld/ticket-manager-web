import { api } from '@/api/client'
import type { StatusRequest, TicketResponse } from '@/api/generated/types.gen'
import type { Profile } from '@/features/auth/session'
import { useTicketPatch } from './useTicketPatch'

type Status = StatusRequest['status']
const transitions: Record<Status, Status[]> = {
  OPEN: ['IN_PROGRESS'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED: ['CLOSED', 'OPEN'],
  CLOSED: ['OPEN'],
}
export function nextStatuses(current: TicketResponse['status']) {
  return typeof current === 'string' && Object.hasOwn(transitions, current)
    ? transitions[current]
    : []
}

export function useTicketStatus(id: string, profile: Profile) {
  const { submit, pending, saving, error, success } = useTicketPatch(
    id,
    profile,
    async (status: Status) => {
      const body: StatusRequest = { status }
      const response = await api.patch<TicketResponse>('/tickets/' + id + '/status', body)
      const data = response.data
      if (
        response.status !== 200 ||
        typeof data?.id !== 'string' ||
        data.id.toLowerCase() !== id.toLowerCase() ||
        data.status !== status
      )
        throw new Error('Statut non confirmé')
      return data
    },
  )
  return {
    submit,
    pending,
    saving,
    success,
    error:
      error?.status === 409
        ? 'Ce changement de statut est en conflit avec la version actuelle du ticket.'
        : (error?.fieldErrors.get('status')?.join(' ') ?? error?.message),
  }
}
