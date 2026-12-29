import { lazy, Suspense } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { ListData, ListResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { Feedback } from '@/components/ui/feedback'
import { env } from '@/config/env'

const TicketTable = lazy(() => import('./TicketTable'))
const loading = <Feedback state="loading" message="Chargement des tickets…" />

function listParams(search: URLSearchParams) {
  const params: NonNullable<ListData['query']> = {}
  function single(key: string) {
    const values = search.getAll(key)
    return values.length === 1 ? values[0] : ''
  }
  const q = single('q').trim()
  if (q && Array.from(q).length <= 100) params.q = q
  const status = single('status')
  if (status === 'OPEN' || status === 'IN_PROGRESS' || status === 'RESOLVED' || status === 'CLOSED')
    params.status = status
  const priority = single('priority')
  if (priority === 'LOW' || priority === 'MEDIUM' || priority === 'HIGH' || priority === 'CRITICAL')
    params.priority = priority
  const assigned = single('assignedTo')
  if (assigned === 'unassigned' || /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(assigned))
    params.assignedTo = assigned
  const sort = single('sort')
  if (/^(createdAt|updatedAt|title),(asc|desc)$/.test(sort))
    params.sort = sort as typeof params.sort
  const page = single('page')
  if (/^\d+$/.test(page) && Number(page) <= 2147483647) params.page = Number(page)
  const size = single('size')
  if (/^\d+$/.test(size) && Number(size) >= 1 && Number(size) <= 100) params.size = Number(size)
  return params
}

export function TicketListPage({ userId }: { userId: string }) {
  const [search] = useSearchParams()
  const params = listParams(search)
  const query = useQuery({
    queryKey: queryKeys(userId).tickets(params),
    queryFn: async ({ signal }) => {
      const { data } = await api.get<ListResponse>('/tickets', { params, signal })
      if (
        !Array.isArray(data?.items) ||
        data.items.some((item) => !item || typeof item !== 'object' || Array.isArray(item))
      )
        throw new Error('Liste invalide')
      return { ...data, items: data.items }
    },
  })
  const total = query.isFetching ? undefined : query.data?.totalElements
  return (
    <>
      <title>{'Tickets · ' + env.appName}</title>
      <Breadcrumbs title="Tickets" />
      <div className="mb-6 flex items-center gap-3">
        <h1>Tickets</h1>
        {!query.isError && typeof total === 'number' && (
          <span className="rounded-full bg-secondary px-3 py-1 text-sm font-semibold text-secondary-foreground">
            {total}
          </span>
        )}
      </div>
      {query.isPending || query.isFetching ? (
        loading
      ) : query.isError ? (
        <Feedback
          state="error"
          message={normalizeApiError(query.error)?.message ?? 'Impossible de charger les tickets.'}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.items.length === 0 ? (
        <Feedback
          state="empty"
          message={
            Object.keys(params).length
              ? 'Aucun ticket pour cette sélection.'
              : 'Aucun ticket pour le moment.'
          }
        />
      ) : (
        <Suspense fallback={loading}>
          <TicketTable tickets={query.data.items} userId={userId} />
        </Suspense>
      )}
    </>
  )
}
