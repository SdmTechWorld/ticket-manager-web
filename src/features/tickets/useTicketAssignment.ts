import { useForm } from 'react-hook-form'
import { api } from '@/api/client'
import type { AssignTicketRequest, TicketResponse } from '@/api/generated/types.gen'
import type { Profile } from '@/features/auth/session'
import { useTicketPatch } from './useTicketPatch'

export function useTicketAssignment(id: string, profile: Profile) {
  const form = useForm<{ agent: string }>({ defaultValues: { agent: '' } })
  const {
    submit: assign,
    pending,
    saving,
    success,
    error,
    reset,
  } = useTicketPatch(
    id,
    profile,
    async (assignedTo: string | null) => {
      const body: AssignTicketRequest = { assignedTo }
      const { status, data } = await api.patch<TicketResponse>('/tickets/' + id + '/assign', body)
      if (
        status !== 200 ||
        typeof data?.id !== 'string' ||
        data.id.toLowerCase() !== id.toLowerCase() ||
        (assignedTo === null
          ? data.assignedTo !== null
          : typeof data.assignedTo !== 'string' ||
            data.assignedTo.toLowerCase() !== assignedTo.toLowerCase())
      )
        throw new Error('Affectation non confirmée')
      return data
    },
    () => form.reset(),
  )
  return {
    assign,
    form,
    pending,
    saving,
    success,
    reset,
    error:
      error?.status === 409
        ? 'Conflit d’affectation. Vérifiez l’affectation actualisée et le rôle de l’agent avant de réessayer.'
        : error?.status === 404
          ? 'Ticket ou agent introuvable.'
          : (error?.fieldErrors.get('assignedTo')?.join(' ') ?? error?.message),
  }
}
export type TicketAssignment = ReturnType<typeof useTicketAssignment>
