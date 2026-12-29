import { canManageTickets } from './ticketActions'
import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { normalizeApiError } from '@/api/errors'
import type { TicketResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { refreshProfile, type Profile } from '@/features/auth/session'

export function useTicketPatch<T>(
  id: string,
  profile: Profile,
  mutationFn: (value: T) => Promise<TicketResponse>,
  onSaved?: () => void,
) {
  const client = useQueryClient()
  const keys = queryKeys(profile.id)
  const view = [...keys.ticketView(id), profile.role]
  const mutationKey = [...keys.ticket(id), 'patch']
  const mutation = useMutation({
    mutationKey,
    networkMode: 'always',
    mutationFn,
    onSuccess(data) {
      onSaved?.()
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
    async onError(cause) {
      const status = normalizeApiError(cause)?.status
      if (status === 403) {
        client.removeQueries({
          queryKey: keys.root,
          predicate: (query) => query.getObserversCount() === 0,
        })
        void refreshProfile(client, profile.id)
      }
      if (status === 403 || status === 404 || status === 409) {
        // Un GET lancé avant le refus peut encore contenir la version obsolète.
        await client.cancelQueries({ queryKey: view })
        await client.invalidateQueries({ queryKey: view })
      }
    },
  })
  function submit(value: T) {
    if (!canManageTickets(profile.role) || client.isMutating({ mutationKey })) return
    mutation.mutate(value)
  }
  return {
    submit,
    pending: useIsMutating({ mutationKey }) > 0,
    saving: mutation.isPending,
    success: mutation.isSuccess,
    error: mutation.error && normalizeApiError(mutation.error),
    reset: mutation.reset,
  }
}
