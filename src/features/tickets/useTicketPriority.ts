import { useState } from 'react'
import { api } from '@/api/client'
import type { PriorityRequest, TicketResponse } from '@/api/generated/types.gen'
import type { Profile } from '@/features/auth/session'
import { type Priority, isPriority } from './priorities'
import { useTicketPatch } from './useTicketPatch'

export function useTicketPriority(id: string, profile: Profile) {
  const [draft, setDraft] = useState<Priority>()
  const { submit, pending, saving, error, success, reset } = useTicketPatch(
    id,
    profile,
    async (priority: Priority) => {
      const body: PriorityRequest = { priority }
      const { data, status } = await api.patch<TicketResponse>('/tickets/' + id + '/priority', body)
      if (
        status !== 200 ||
        typeof data?.id !== 'string' ||
        data.id.toLowerCase() !== id.toLowerCase() ||
        data.priority !== priority
      )
        throw new Error('Priorité non confirmée')
      return data
    },
    () => setDraft(undefined),
  )
  function select(value: string) {
    if (!pending && isPriority(value)) {
      reset()
      setDraft(value)
    }
  }
  return {
    draft,
    select,
    submit,
    pending,
    saving,
    success,
    error:
      error?.status === 409
        ? 'Conflit de priorité. Vérifiez la priorité actuelle avant de réessayer.'
        : (error?.fieldErrors.get('priority')?.join(' ') ?? error?.message),
  }
}
