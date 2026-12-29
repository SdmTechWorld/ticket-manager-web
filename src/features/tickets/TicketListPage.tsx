import { lazy, Suspense, useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { ListData, ListResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { FormField } from '@/components/ui/form-field'
import { Feedback } from '@/components/ui/feedback'
import { env } from '@/config/env'

const TicketTable = lazy(() => import('./TicketTable'))
const loading = <Feedback state="loading" message="Chargement des tickets…" />

const maxSearchLength = 100

function listParams(search: URLSearchParams) {
  const params: NonNullable<ListData['query']> = {}
  function single(key: string) {
    const values = search.getAll(key)
    return values.length === 1 ? values[0] : ''
  }
  const q = single('q').trim()
  if (q && Array.from(q).length <= maxSearchLength) params.q = q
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
  const location = useLocation()
  const navigate = useNavigate()
  const applied = params.q ?? ''
  const [input, setInput] = useState({ key: location.key, value: applied })
  // Conserver les espaces de saisie après notre mise à jour, suivre les autres navigations.
  if (input.key !== location.key) {
    setInput({ key: location.key, value: input.value.trim() === applied ? input.value : applied })
  }
  const text = input.value.trim()
  const tooLong = Array.from(text).length > maxSearchLength
  const waiting = text !== applied && !tooLong

  useEffect(() => {
    if (!waiting) return
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(location.search)
      if (input.value.trim()) next.set('q', input.value.trim())
      else next.delete('q')
      next.delete('page')
      void navigate({ search: next.toString(), hash: location.hash }, { replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [input.value, location, navigate, waiting])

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
  const total = waiting || query.isFetching ? undefined : query.data?.totalElements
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
      <FormField
        type="search"
        label="Rechercher des tickets"
        name="q"
        placeholder="Titre ou description"
        wrapperClassName="mb-6 max-w-xl"
        value={input.value}
        onChange={(event) => setInput({ key: location.key, value: event.target.value })}
        error={tooLong ? 'Limitez la recherche à 100 caractères.' : undefined}
      />
      {waiting || query.isPending || query.isFetching ? (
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
