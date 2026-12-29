import { api } from '@/api/client'
import type { StatusRequest, TicketResponse } from '@/api/generated/types.gen'
import type { Profile } from '@/features/auth/session'
import { useTicketPatch } from './useTicketPatch'

type Status = StatusRequest['status']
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
        ? 'Le changement de statut a été refusé en raison d’un conflit. Vérifiez le statut actualisé avant de choisir une autre action.'
        : (error?.fieldErrors.get('status')?.join(' ') ?? error?.message),
  }
}
