import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import { refreshProfile } from '@/features/auth/session'

export function useTicketDeletion(userId: string, id: string) {
  const [open, setOpen] = useState(false)
  const client = useQueryClient()
  const keys = queryKeys(userId)
  const ticket = keys.ticket(id)
  const mutationKey = [...ticket, 'delete']
  const pending = useIsMutating({ mutationKey }) > 0
  const { mutate, error, reset, isSuccess } = useMutation({
    mutationKey,
    retry: false,
    networkMode: 'always',
    mutationFn: async () => {
      const response = await api.delete('/tickets/' + id, { timeout: 15_000 })
      if (response.status !== 204) throw new Error('Suppression non confirmée')
    },
    onSuccess() {
      client.removeQueries({ queryKey: ticket })
      for (const queryKey of [keys.ticketLists, keys.dashboard]) {
        client.removeQueries({ queryKey, type: 'inactive' })
        void client.invalidateQueries({ queryKey })
      }
    },
    onError(cause) {
      const status = normalizeApiError(cause)?.status
      if (status === 403 || status === 404) {
        client.removeQueries({ queryKey: ticket })
        client.removeQueries({
          queryKey: keys.root,
          predicate: (query) => query.getObserversCount() === 0,
        })
        if (status === 403) void refreshProfile(client, userId)
      }
    },
  })
  function confirm() {
    if (client.isMutating({ mutationKey })) return
    mutate()
  }

  function onOpenChange(next: boolean) {
    if (!pending) {
      reset()
      setOpen(next)
    }
  }
  const status = error && normalizeApiError(error)?.status
  return { isSuccess, status, open, onOpenChange, pending, error, confirm }
}
export type TicketDeletion = ReturnType<typeof useTicketDeletion>
