import { api } from '@/api/client'
import type { ListData, ListResponse } from '@/api/generated/types.gen'

export async function fetchTickets(params: ListData['query'], signal: AbortSignal) {
  const { data } = await api.get<ListResponse>('/tickets', { params, signal })
  if (
    !Array.isArray(data?.items) ||
    data.items.some((item) => !item || typeof item !== 'object' || Array.isArray(item))
  )
    throw new Error('Liste invalide')
  return { ...data, items: data.items }
}
