import { lazy, Suspense, useEffect, useEffectEvent, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { ListData, ListResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { FormField } from '@/components/ui/form-field'
import { Feedback } from '@/components/ui/feedback'
import { env } from '@/config/env'

import type { Profile } from '@/features/auth/session'
import { AssignmentFilter, agentUuid } from './AssignmentFilter'
import { statuses, isStatus } from './statuses'
import { priorities, isPriority } from './priorities'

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
  if (isStatus(status)) params.status = status
  const priority = single('priority')
  if (isPriority(priority)) params.priority = priority
  const assigned = single('assignedTo')
  if (assigned === 'unassigned' || agentUuid.test(assigned)) params.assignedTo = assigned
  const sort = single('sort')
  if (/^(createdAt|updatedAt|title),(asc|desc)$/.test(sort))
    params.sort = sort as typeof params.sort
  const page = single('page')
  if (/^\d+$/.test(page) && Number(page) <= 2147483647) params.page = Number(page)
  const size = single('size')
  if (/^\d+$/.test(size) && Number(size) >= 1 && Number(size) <= 100) params.size = Number(size)
  return params
}

export function TicketListPage({ userId, role }: { userId: string; role: Profile['role'] }) {
  const [search] = useSearchParams()
  const params = listParams(search)
  const location = useLocation()
  const navigate = useNavigate()
  const applied = params.q ?? ''
  const navigation = useNavigationType()
  const [input, setInput] = useState({ key: location.key, value: applied })
  if (input.key !== location.key) {
    // Un retour dans l’historique peut restaurer le même q et le même état de navigation.
    const local = navigation !== 'POP' && location.state?.ticketFilterFrom === input.key
    setInput({ key: location.key, value: local ? input.value : applied })
  }
  const text = input.value.trim()
  const tooLong = Array.from(text).length > maxSearchLength
  const waiting = text !== applied && !tooLong

  function updateFilter(name: 'q' | 'status' | 'priority' | 'assignedTo', value: string) {
    const next = new URLSearchParams(search)
    if (value) next.set(name, value)
    else next.delete(name)
    next.delete('page')
    void navigate(
      { search: next.toString(), hash: location.hash },
      { replace: name === 'q', state: { ticketFilterFrom: location.key } },
    )
  }

  // Lire les filtres les plus récents sans relancer le délai à chaque sélection.
  const applySearch = useEffectEvent(() => updateFilter('q', text))
  useEffect(() => {
    if (!waiting) return
    const timer = window.setTimeout(() => applySearch(), 300)
    return () => window.clearTimeout(timer)
  }, [input.value, waiting])

  const query = useQuery({
    enabled: !waiting,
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
      <div className="mb-6 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_11rem_12rem_12rem]">
        <FormField
          type="search"
          label="Rechercher des tickets"
          name="q"
          placeholder="Titre ou description"
          value={input.value}
          onChange={(event) => setInput({ key: location.key, value: event.target.value })}
          error={tooLong ? 'Limitez la recherche à 100 caractères.' : undefined}
        />
        <FormField
          as="select"
          label="Statut"
          name="status"
          value={params.status ?? ''}
          onChange={(event) => updateFilter('status', event.target.value)}
        >
          <option value="">Tous les statuts</option>
          {Object.entries(statuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FormField>
        <FormField
          as="select"
          label="Priorité"
          name="priority"
          value={params.priority ?? ''}
          onChange={(event) => updateFilter('priority', event.target.value)}
        >
          <option value="">Toutes les priorités</option>
          {Object.entries(priorities).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FormField>
        <AssignmentFilter
          key={[userId, role].join('/')}
          assignedTo={params.assignedTo}
          self={role === 'AGENT' ? userId : undefined}
          onChange={(value) => updateFilter('assignedTo', value)}
        />
      </div>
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
