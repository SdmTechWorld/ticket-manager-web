import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { CreateCommentRequest } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'

// TicketAccess reste monté pendant la vérification des droits au retour sur l’onglet.
export function useCommentComposer(ticketId: string, userId: string) {
  const client = useQueryClient()
  const [draft, setDraft] = useState('')
  const mutation = useMutation({
    mutationFn: async (body: CreateCommentRequest) => {
      const response = await api.post('/tickets/' + ticketId + '/comments', body)
      if (response.status !== 201) throw new Error('Création non confirmée')
    },
    onSuccess: async () => {
      setDraft('')
      const filter = { queryKey: queryKeys(userId).comments(ticketId) }
      // Une première lecture encore en cours peut précéder la création.
      await client.cancelQueries(filter)
      void client.invalidateQueries(filter)
    },
  })
  const content = draft.trim()
  const length = Array.from(content).length
  const error = mutation.isError ? normalizeApiError(mutation.error) : null
  return {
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
