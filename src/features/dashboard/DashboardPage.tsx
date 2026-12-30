import { lazy, Suspense, useId } from 'react'
import { fetchTickets } from '@/features/tickets/fetchTickets'
import { priorities } from '@/features/tickets/priorities'
import { statuses } from '@/features/tickets/statuses'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CircleCheck, Inbox, Tickets, UserRoundMinus } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { DashboardStats } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Feedback } from '@/components/ui/feedback'
import { env } from '@/config/env'
import { refreshProfile } from '@/features/auth/session'

const TicketTable = lazy(() => import('@/features/tickets/TicketTable'))
const recentParams = { sort: 'createdAt,desc', size: 5 } as const
const recentLoading = <Feedback state="loading" message="Chargement des tickets récents…" />

const count = new Intl.NumberFormat('fr-FR')

const compactCount = new Intl.NumberFormat('fr-FR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const DistributionDonut = lazy(() => import('./DistributionDonut'))

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

const statusColors = {
  OPEN: 'var(--primary)',
  IN_PROGRESS: 'var(--warning)',
  RESOLVED: 'var(--success)',
  CLOSED: 'var(--muted-foreground)',
} satisfies Record<keyof typeof statuses, string>

const priorityColors = {
  LOW: 'var(--muted-foreground)',
  MEDIUM: 'var(--primary)',
  HIGH: 'var(--warning)',
  CRITICAL: 'var(--danger)',
} satisfies Record<keyof typeof priorities, string>

function Distribution<K extends string>({
  title,
  labels,
  colors,
  counts,
}: {
  title: string
  labels: Record<K, string>
  colors: Record<K, string>
  counts: Record<string, number> | undefined
}) {
  const titleId = useId()
  const rows = (Object.keys(labels) as K[]).map((key) => ({
    label: labels[key],
    value: counts?.[key],
    fill: colors[key],
  }))
  const slices = rows.flatMap(({ value, ...row }) => (isCount(value) ? [{ ...row, value }] : []))
  const complete = slices.length === rows.length
  const total = slices.reduce((sum, row) => sum + row.value, 0)
  return (
    <Card aria-labelledby={titleId} className="@container p-5 sm:p-6">
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-4 grid items-center gap-5 @[400px]:grid-cols-[200px_1fr]">
        {!complete ? (
          <p className="text-sm text-muted-foreground">Données incomplètes</p>
        ) : total === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun ticket pour le moment.</p>
        ) : (
          <div aria-hidden="true" className="relative justify-self-center">
            <Suspense
              fallback={<div className="size-[200px] rounded-full border-[30px] border-accent" />}
            >
              <DistributionDonut data={slices} />
            </Suspense>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tabular-nums">
                {total < 1_000_000 ? count.format(total) : compactCount.format(total)}
              </span>
              <span className="text-sm text-muted-foreground">
                {total === 1 ? 'ticket' : 'tickets'}
              </span>
            </div>
          </div>
        )}
        <dl className="divide-y divide-border">
          {rows.map(({ label, value, fill }) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <dt className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="size-3 rounded-full"
                  style={{ backgroundColor: fill }}
                />
                {label}
              </dt>
              <dd className="font-semibold tabular-nums wrap-anywhere">
                {isCount(value) ? count.format(value) : 'Indisponible'}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  )
}

function Workloads({ workloads }: Pick<DashboardStats, 'workloads'>) {
  return (
    <Card aria-labelledby="workloads-title" className="mt-6 p-5 sm:p-6">
      <h2 id="workloads-title" className="text-lg font-semibold">
        Charge des agents
      </h2>
      {!Array.isArray(workloads) ? (
        <p className="mt-4 text-sm text-muted-foreground">Charge indisponible.</p>
      ) : workloads.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Aucun agent à afficher.</p>
      ) : (
        <table
          aria-labelledby="workloads-title"
          className="mt-4 w-full table-fixed text-left text-sm"
        >
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="pb-3 font-medium">
                Identifiant de l’agent
              </th>
              <th scope="col" className="w-2/5 pb-3 text-right font-medium">
                Tickets actifs
              </th>
            </tr>
          </thead>
          <tbody>
            {workloads.map((row, index) => (
              <tr key={index} className="border-t border-border">
                <th scope="row" className="py-3 pr-3 font-mono font-normal wrap-anywhere">
                  {typeof row?.agentId === 'string' && row.agentId.trim()
                    ? row.agentId
                    : 'Agent inconnu'}
                </th>
                <td className="py-3 text-right font-semibold tabular-nums wrap-anywhere">
                  {isCount(row?.active) ? count.format(row.active) : 'Indisponible'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}

function Indicators({ stats }: { stats: DashboardStats }) {
  const metrics = [
    {
      label: 'Total des tickets',
      value: stats.total,
      icon: Tickets,
      tone: 'bg-primary text-solid-foreground',
    },
    {
      label: 'Tickets ouverts',
      value: stats.byStatus?.OPEN,
      icon: Inbox,
      tone: 'bg-secondary text-secondary-foreground',
    },
    {
      label: 'Tickets résolus',
      value: stats.byStatus?.RESOLVED,
      icon: CircleCheck,
      tone: 'bg-accent text-success-ink',
    },
    {
      label: 'Actifs non affectés',
      value: stats.unassignedActive,
      icon: UserRoundMinus,
      tone: 'bg-accent text-warning-ink',
    },
  ]
  return (
    <section aria-label="Indicateurs des tickets">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="flex flex-col justify-between gap-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-muted-foreground">{label}</h2>
              <span className={'shrink-0 rounded-xl p-2 ' + tone}>
                <Icon size={20} aria-hidden />
              </span>
            </div>
            {isCount(value) ? (
              <p className="text-3xl font-bold tabular-nums wrap-anywhere">{count.format(value)}</p>
            ) : (
              <p className="text-muted-foreground">Indisponible</p>
            )}
          </Card>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Les tickets actifs sont les tickets ouverts ou en cours de traitement.
      </p>
    </section>
  )
}

export function DashboardPage({ userId }: { userId: string }) {
  const client = useQueryClient()
  const keys = queryKeys(userId)
  async function load<T>(signal: AbortSignal, request: () => Promise<T>) {
    try {
      return await request()
    } catch (cause) {
      if (!signal.aborted && normalizeApiError(cause)?.status === 403) {
        client.removeQueries({
          queryKey: keys.root,
          predicate: (query) => query.getObserversCount() === 0,
        })
        void refreshProfile(client, userId)
      }
      throw cause
    }
  }
  const query = useQuery({
    queryKey: keys.dashboard,
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) =>
      load(signal, async () => {
        const { data } = await api.get<DashboardStats>('/dashboard/stats', { signal })
        if (!data || typeof data !== 'object' || Array.isArray(data))
          throw new Error('Statistiques invalides')
        return data
      }),
  })
  const recent = useQuery({
    queryKey: keys.tickets(recentParams),
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => load(signal, () => fetchTickets(recentParams, signal)),
  })
  if (
    [query, recent].some(
      (result) => result.isError && normalizeApiError(result.error)?.status === 403,
    )
  )
    return <Navigate replace to="/403" />
  return (
    <>
      <title>{'Tableau de bord · ' + env.appName}</title>
      <Breadcrumbs title="Tableau de bord" />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1>Tableau de bord</h1>
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={query.isFetching || recent.isFetching || query.isPaused || recent.isPaused}
            onClick={() => {
              void query.refetch()
              void recent.refetch()
            }}
          >
            Actualiser
          </Button>
          <Button asChild variant="secondary">
            <Link to="/tickets">
              Voir les tickets <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
      {query.isPaused || query.isPending || query.isFetching ? (
        <Feedback
          state="loading"
          message={query.isPaused ? 'En attente de connexion…' : 'Chargement des indicateurs…'}
        />
      ) : query.isError ? (
        <Feedback
          state="error"
          message="Impossible de charger les indicateurs."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          <Indicators stats={query.data} />
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Distribution
              title="Répartition par statut"
              labels={statuses}
              colors={statusColors}
              counts={query.data.byStatus}
            />
            <Distribution
              title="Répartition par priorité"
              labels={priorities}
              colors={priorityColors}
              counts={query.data.byPriority}
            />
          </div>
          <Workloads workloads={query.data.workloads} />
        </>
      )}
      <Card aria-labelledby="recent-title" className="mt-6 p-5 sm:p-6">
        <h2 id="recent-title" className="mb-4 text-lg font-semibold">
          Tickets récents
        </h2>
        {recent.isPaused ? (
          <Feedback state="loading" message="Tickets récents en attente de connexion…" />
        ) : recent.isPending || recent.isFetching ? (
          recentLoading
        ) : recent.isError ? (
          <Feedback
            state="error"
            message="Impossible de charger les tickets récents."
            onRetry={() => void recent.refetch()}
          />
        ) : recent.data.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun ticket récent.</p>
        ) : (
          <Suspense fallback={recentLoading}>
            <TicketTable userId={userId} tickets={recent.data.items.slice(0, recentParams.size)} />
          </Suspense>
        )}
      </Card>
    </>
  )
}
