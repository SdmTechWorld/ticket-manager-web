import { uuid } from '@/lib/uuid'
import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { AgentPage, AgentResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { refreshPermissions } from '@/features/auth/session'

async function loadAgents(signal: AbortSignal) {
  const agents = new Map<string, AgentResponse>()
  const counts = new Map<string, number>()
  const prefixes = new Set<string>()
  const collisions = new Set<string>()
  const size = 100
  for (let page = 0; ; page++) {
    const { data } = await api.get<AgentPage>('/agents', { params: { page, size }, signal })
    if (
      !Array.isArray(data?.items) ||
      data.page !== page ||
      !Number.isSafeInteger(data.totalPages) ||
      data.totalPages < 0 ||
      (!data.items.length && page + 1 < data.totalPages)
    )
      throw new Error('Page d’agents invalide')
    for (const agent of data.items) {
      if (!uuid.test(agent?.id) || typeof agent.name !== 'string' || !agent.name.trim())
        throw new Error('Agent invalide')
      const id = agent.id.toLowerCase()
      if (agents.has(id)) continue
      const name = agent.name.trim()
      const prefix = id.slice(0, 8)
      if (prefixes.has(prefix)) collisions.add(prefix)
      prefixes.add(prefix)
      agents.set(id, { id, name })
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    if (page + 1 >= data.totalPages) break
  }
  return Array.from(agents.values(), ({ id, name }) => ({
    id,
    label:
      counts.get(name) === 1
        ? name
        : name + ' · ' + (collisions.has(id.slice(0, 8)) ? id : id.slice(0, 8)),
  }))
}

export function useAgents(userId: string, enabled = true) {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: queryKeys(userId).agents,
    enabled,
    queryFn: ({ signal }) => loadAgents(signal),
  })
  const forbidden = enabled && query.isError && normalizeApiError(query.error)?.status === 403
  useEffect(() => {
    if (forbidden) void refreshPermissions(client, userId)
  }, [client, forbidden, userId])
  const agents = enabled && !query.isError ? (query.data ?? []) : []
  const hint = !enabled
    ? undefined
    : query.isError
      ? 'Liste des agents indisponible.'
      : query.isPending
        ? 'Chargement des agents…'
        : !agents.length
          ? 'Aucun agent disponible.'
          : undefined
  return { agents, forbidden, hint, retry: enabled && query.isError ? query.refetch : undefined }
}
