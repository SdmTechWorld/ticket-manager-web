import { useForm } from 'react-hook-form'
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { AssignTicketRequest, TicketResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { refreshProfile, type Profile } from '@/features/auth/session'

export function useTicketAssignment(id: string, profile: Profile) {
  const form = useForm<{ agent: string }>({ defaultValues: { agent: '' } })
  const client = useQueryClient()
  const keys = queryKeys(profile.id)
  const view = [...keys.ticketView(id), profile.role]
  const mutationKey = [...keys.ticket(id), 'assign']
  const mutation = useMutation({
    mutationKey,
    networkMode: 'always',
    mutationFn: async (assignedTo: string | null) => {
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
    onSuccess(data) {
      form.reset()
      const state = client.getQueryState(view)
      if (
        state?.status === 'success' &&
        state.fetchStatus === 'idle' &&
        typeof state.data === 'object'
      ) {
        client.setQueryData(view, data)
      } else {
        void client.cancelQueries({ queryKey: view })
        void client.invalidateQueries({ queryKey: view })
      }
      void client.invalidateQueries({ queryKey: keys.ticketLists })
      void client.invalidateQueries({ queryKey: keys.dashboard })
    },
    onError(cause) {
      const status = normalizeApiError(cause)?.status
      if (status === 403) {
        client.removeQueries({
          queryKey: keys.root,
          predicate: (query) => query.getObserversCount() === 0,
        })
        void refreshProfile(client, profile.id)
      }
      if (status === 403 || status === 404 || status === 409)
        void client.invalidateQueries({ queryKey: view })
    },
  })
  const error = mutation.error && normalizeApiError(mutation.error)
  function assign(target: string | null) {
    if (profile.role === 'CUSTOMER' || client.isMutating({ mutationKey })) return
    mutation.mutate(target)
  }
  return {
    assign,
    form,
    pending: useIsMutating({ mutationKey }) > 0,
    success: mutation.isSuccess,
    error:
      error?.status === 409
        ? 'Affectation refusée. Vérifiez que le compte est un agent et que le ticket peut lui être affecté.'
        : error?.status === 404
          ? 'Ticket ou agent introuvable.'
          : (error?.fieldErrors.get('assignedTo')?.join(' ') ?? error?.message),
    reset: mutation.reset,
  }
}
export type TicketAssignment = ReturnType<typeof useTicketAssignment>
