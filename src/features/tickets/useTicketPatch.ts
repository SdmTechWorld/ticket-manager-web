import { refreshTicketQueries, refreshTicketSummaries } from './ticketCache'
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
    onMutate: () => client.getQueryState(view),
    onSuccess(data, _value, before) {
      onSaved?.()
      const state = client.getQueryState(view)
      if (
        // Si le détail a changé pendant le PATCH, seul le serveur peut départager les versions.
        state === before &&
        state?.status === 'success' &&
        state.fetchStatus === 'idle' &&
        typeof state.data === 'object'
      ) {
        client.setQueryData(view, data)
      } else {
        void refreshTicketQueries(client, view)
      }
      refreshTicketSummaries(client, keys)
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
        if (status === 409) refreshTicketSummaries(client, keys)
        await refreshTicketQueries(client, view)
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
