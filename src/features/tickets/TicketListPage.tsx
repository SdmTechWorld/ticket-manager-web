import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { ListData, ListResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Feedback } from '@/components/ui/feedback'
import { env } from '@/config/env'

import type { Profile } from '@/features/auth/session'
import { AssignmentFilter, agentUuid } from './AssignmentFilter'
import { statuses, isStatus } from './statuses'
import { priorities, isPriority } from './priorities'

const TicketTable = lazy(() => import('./TicketTable'))
const loading = <Feedback state="loading" message="Chargement des tickets…" />

type ListParams = NonNullable<ListData['query']>
type Sort = NonNullable<ListParams['sort']>
const sorts: Record<Sort, string> = {
  'createdAt,desc': 'Création récente',
  'createdAt,asc': 'Création ancienne',
  'updatedAt,desc': 'Modification récente',
  'updatedAt,asc': 'Modification ancienne',
  'title,asc': 'Titre de A à Z',
  'title,desc': 'Titre de Z à A',
}
const pageSizes = [10, 20, 50, 100]
const maxSearchLength = 100

function listParams(search: URLSearchParams) {
  const params: ListParams = {}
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
  if (Object.hasOwn(sorts, sort)) params.sort = sort as Sort
  const page = single('page')
  if (/^\d+$/.test(page) && Number(page) <= 2147483647) params.page = Number(page)
  const size = single('size')
  if (/^\d+$/.test(size) && Number(size) >= 1 && Number(size) <= 100) params.size = Number(size)
  // Garder l’ordre du lien partagé et ne réécrire que les valeurs corrigées.
  const clean = new URLSearchParams()
  for (const key of search.keys()) {
    if (Object.hasOwn(params, key)) clean.set(key, String(params[key as keyof ListParams]))
  }
  return { params, clean }
}

export function TicketListPage({ userId, role }: { userId: string; role: Profile['role'] }) {
  const [search] = useSearchParams()
  const { params, clean } = listParams(search)
  const location = useLocation()
  const navigate = useNavigate()
  const normalized = clean.toString()
  useEffect(() => {
    if (normalized !== search.toString()) {
      void navigate({ search: normalized, hash: location.hash }, { replace: true })
    }
  }, [normalized, search, location.hash, navigate])

  const applied = params.q ?? ''
  const navigation = useNavigationType()
  const [input, setInput] = useState({ key: location.key, draftVersion: 0, value: applied })
  if (input.key !== location.key) {
    // Un retour dans l’historique peut restaurer le même q et le même état de navigation.
    const local = navigation !== 'POP' && location.state?.ticketFilterFrom === input.key
    setInput({
      key: location.key,
      draftVersion: local ? input.draftVersion : input.draftVersion + 1,
      value: local ? input.value : applied,
    })
  }
  const text = input.value.trim()
  const tooLong = Array.from(text).length > maxSearchLength
  const waiting = text !== applied && !tooLong

  function updateFilter(name: keyof ListParams, value: string) {
    const next = new URLSearchParams(clean)
    if (value) next.set(name, value)
    else next.delete(name)
    if (name !== 'page') next.delete('page')
    void navigate(
      { search: next.toString(), hash: location.hash },
      { state: { ticketFilterFrom: location.key } },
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
  const results = useRef<HTMLDivElement>(null)
  const size = params.size ?? 20
  const page = params.page ?? 0
  const total = waiting || query.isFetching ? undefined : query.data?.totalElements
  const pages =
    query.data?.totalPages ?? (typeof total === 'number' ? Math.ceil(total / size) : undefined)
  function goToPage(index: number) {
    updateFilter('page', String(index))
    results.current?.focus()
  }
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
          onChange={(event) => setInput({ ...input, value: event.target.value })}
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
          key={[userId, role, input.draftVersion].join('/')}
          assignedTo={params.assignedTo}
          self={role === 'AGENT' ? userId : undefined}
          onChange={(value) => updateFilter('assignedTo', value)}
        />
      </div>
      <div className="mb-4 grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_12rem]">
        <FormField
          as="select"
          name="sort"
          wrapperClassName="xl:max-w-xs"
          label="Trier par"
          value={params.sort ?? 'createdAt,desc'}
          onChange={(event) => updateFilter('sort', event.target.value)}
        >
          {Object.entries(sorts).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </FormField>
        <FormField
          as="select"
          name="size"
          label="Tickets par page"
          value={size}
          onChange={(event) => updateFilter('size', event.target.value)}
        >
          {!pageSizes.includes(size) && <option value={size}>{size}</option>}
          {pageSizes.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </FormField>
      </div>
      <div ref={results} tabIndex={-1} role="region" aria-label="Résultats des tickets">
        {waiting || query.isPending || query.isFetching ? (
          loading
        ) : query.isError ? (
          <Feedback
            state="error"
            message={
              normalizeApiError(query.error)?.message ?? 'Impossible de charger les tickets.'
            }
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
      </div>
      {!waiting && query.isSuccess && !query.isFetching && (
        <nav
          aria-label="Pagination des tickets"
          className="mt-5 flex flex-wrap items-center justify-between gap-3"
        >
          <Button variant="secondary" disabled={page === 0} onClick={() => goToPage(page - 1)}>
            Précédent
          </Button>
          <span
            role="status"
            className="text-sm max-sm:order-first max-sm:w-full max-sm:text-center"
          >
            Page {page + 1}
            {pages !== undefined && pages > page ? ' sur ' + pages : ''}
          </span>
          <Button
            variant="secondary"
            disabled={!query.data.items.length || !pages || page + 1 >= pages}
            onClick={() => goToPage(page + 1)}
          >
            Suivant
          </Button>
        </nav>
      )}
    </>
  )
}
