import { lazy, Suspense } from 'react'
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

const count = new Intl.NumberFormat('fr-FR')

const compactCount = new Intl.NumberFormat('fr-FR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const StatusDonut = lazy(() => import('./StatusDonut'))

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

const colors = {
  OPEN: 'var(--primary)',
  IN_PROGRESS: 'var(--warning)',
  RESOLVED: 'var(--success)',
  CLOSED: 'var(--muted-foreground)',
} satisfies Record<keyof typeof statuses, string>

function StatusDistribution({ byStatus }: Pick<DashboardStats, 'byStatus'>) {
  const rows = (Object.keys(statuses) as (keyof typeof statuses)[]).map((status) => ({
    label: statuses[status],
    value: byStatus?.[status],
    fill: colors[status],
  }))
  const slices = rows.flatMap(({ value, ...row }) => (isCount(value) ? [{ ...row, value }] : []))
  const complete = slices.length === rows.length
  const total = slices.reduce((sum, row) => sum + row.value, 0)
  return (
    <Card aria-labelledby="status-title" className="mt-6 p-5 sm:p-7">
      <h2 id="status-title" className="text-lg font-semibold">
        Répartition par statut
      </h2>
      <div className="mt-4 grid items-center gap-5 sm:grid-cols-[minmax(200px,1fr)_1.5fr] sm:gap-10">
        {!complete ? (
          <p className="text-sm text-muted-foreground">Données incomplètes</p>
        ) : total === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun ticket pour le moment.</p>
        ) : (
          <div aria-hidden="true" className="relative justify-self-center">
            <Suspense
              fallback={<div className="size-[200px] rounded-full border-[30px] border-accent" />}
            >
              <StatusDonut data={slices} />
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
  const query = useQuery({
    queryKey: keys.dashboard,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      try {
        const { data } = await api.get<DashboardStats>('/dashboard/stats', { signal })
        if (!data || typeof data !== 'object' || Array.isArray(data))
          throw new Error('Statistiques invalides')
        return data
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
    },
  })
  if (query.isError && normalizeApiError(query.error)?.status === 403)
    return <Navigate replace to="/403" />
  return (
    <>
      <title>{'Tableau de bord · ' + env.appName}</title>
      <Breadcrumbs title="Tableau de bord" />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1>Tableau de bord</h1>
        <Button asChild variant="secondary">
          <Link to="/tickets">
            Voir les tickets <ArrowRight aria-hidden />
          </Link>
        </Button>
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
          {' '}
          <Indicators stats={query.data} />
          <StatusDistribution byStatus={query.data.byStatus} />
        </>
      )}
    </>
  )
}
