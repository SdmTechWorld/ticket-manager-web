import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { CreateCommentRequest } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { refreshProfile } from '@/features/auth/session'
import { refreshTicketQueries } from '@/features/tickets/ticketCache'

// TicketAccess reste monté pendant la vérification des droits au retour sur l’onglet.
export function useCommentComposer(ticketId: string, userId: string) {
  const client = useQueryClient()
  const keys = queryKeys(userId)
  const [draft, setDraft] = useState('')
  const [page, setPage] = useState<number | 'last'>(0)
  const lastPageKey = [...keys.comments(ticketId), 'last']
  const mutation = useMutation({
    mutationFn: async (body: CreateCommentRequest) => {
      const response = await api.post('/tickets/' + ticketId + '/comments', body)
      if (response.status !== 201) throw new Error('Création non confirmée')
    },
    onSuccess() {
      setDraft('')
      setPage('last')
      client.removeQueries({ queryKey: keys.comments(ticketId), type: 'inactive' })
      void refreshTicketQueries(client, lastPageKey)
    },
    onError(cause) {
      const status = normalizeApiError(cause)?.status
      if (status !== 403 && status !== 404) return

      client.removeQueries({ queryKey: keys.comments(ticketId) })
      client.removeQueries({
        queryKey: keys.root,
        predicate: (query) => query.getObserversCount() === 0,
      })
      if (status === 403) void refreshProfile(client, userId)
      // Effacer aussi le détail actif avant la relecture, même si celle-ci échoue.
      return client.resetQueries({ queryKey: keys.ticketView(ticketId) })
    },
  })
  const content = draft.trim()
  const length = Array.from(content).length
  const error = mutation.isError ? normalizeApiError(mutation.error) : null
  return {
    page,
    setPage,
    lastPageKey,
    draft,
    length,
    pending: mutation.isPending,
    sent: mutation.isSuccess,
    error: error?.fieldErrors.get('content')?.[0] ?? error?.message,
    change(value: string) {
      if (mutation.isError || mutation.isSuccess) mutation.reset()
      setDraft(value)
    },
    send() {
      if (length && length <= 2000 && !mutation.isPending) mutation.mutate({ content })
    },
  }
}

export type CommentComposer = ReturnType<typeof useCommentComposer>
