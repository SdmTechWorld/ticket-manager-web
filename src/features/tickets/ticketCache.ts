import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type { queryKeys } from '@/api/queryKeys'

// Une invalidation seule réutilise la première lecture si elle est encore en cours.
// Annuler aussi cette lecture pour repartir d’une requête postérieure à la mutation.
export function refreshTicketQueries(client: QueryClient, queryKey: QueryKey) {
  void client.cancelQueries({ queryKey })
  return client.invalidateQueries({ queryKey })
}

export function refreshTicketSummaries(
  client: QueryClient,
  keys: ReturnType<typeof queryKeys>,
  options: { deleted?: boolean } = {},
) {
  for (const queryKey of [keys.ticketLists, keys.dashboard]) {
    if (options.deleted) client.removeQueries({ queryKey, type: 'inactive' })
    void refreshTicketQueries(client, queryKey)
  }
}
