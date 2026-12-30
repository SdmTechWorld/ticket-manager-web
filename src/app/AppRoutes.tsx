import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { useCommentComposer } from '@/features/comments/useCommentComposer'
import { ticketActions } from '@/features/tickets/ticketActions'
import { PriorityForm } from '@/features/tickets/PriorityForm'
import { useTicketPriority } from '@/features/tickets/useTicketPriority'
import { StatusActions } from '@/features/tickets/StatusActions'
import { useTicketStatus } from '@/features/tickets/useTicketStatus'
import { useTicketAssignment } from '@/features/tickets/useTicketAssignment'
import { AssignmentForm } from '@/features/tickets/AssignmentForm'
import { useTicketLocation } from './ticketLocation'
import { useTicketDeletion, type TicketDeletion } from '@/features/tickets/useTicketDeletion'
import { TicketDetailPage } from '@/features/tickets/TicketDetailPage'
import { TicketFormPage } from '@/features/tickets/TicketFormPage'
import { TicketListPage } from '@/features/tickets/TicketListPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { ErrorPage } from './ErrorPage'
import { Breadcrumbs } from './Breadcrumbs'
import { routes } from './routes'
import { lazy, useContext, useEffect, useState } from 'react'
import { Link, matchPath, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, onLogout } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { TicketResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Feedback } from '@/components/ui/feedback'
import { env } from '@/config/env'
import { LoginPage } from '@/features/auth/LoginPage'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { CurrentUser } from '@/features/auth/SessionProvider'
import type { Profile } from '@/features/auth/session'

const Roadmap = lazy(() => import('@/Roadmap'))
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function home(profile: Profile) {
  return profile.role === 'CUSTOMER' ? '/tickets' : '/dashboard'
}

function destination(from: unknown, profile: Profile) {
  if (typeof from === 'string') {
    const path = from.split(/[?#]/, 1)[0]
    const route = routes.find(({ path: pattern }) => {
      const match = matchPath(pattern, path)
      return match && (!match.params.id || uuid.test(match.params.id))
    })
    if (route?.roles.includes(profile.role)) return from
  }
  return home(profile)
}

function ErrorView({ code }: { code: 403 | 404 }) {
  const profile = useContext(CurrentUser)
  return <ErrorPage code={code} home={profile ? home(profile) : undefined} />
}

function Page({ title }: { title: string }) {
  const profile = useContext(CurrentUser)
  return (
    <>
      <title>{title + ' · ' + env.appName}</title>
      <Breadcrumbs title={title} />
      <Card className="p-6 sm:p-10">
        <h1>{title}</h1>
        <p className="wrap-anywhere">
          Bienvenue, {profile?.name}. Cette page est en cours de préparation.
        </p>
        <Button asChild variant="secondary" className="mt-6">
          <Link to="/">Plan de développement</Link>
        </Button>
      </Card>
    </>
  )
}

type TicketGateProps = { id: string; profile: Profile; edit: boolean }

function TicketGate(props: TicketGateProps) {
  const location = useTicketLocation()
  const deletion = useTicketDeletion(props.profile.id, props.id)
  if (deletion.isSuccess) return <Navigate replace to={location('/tickets')} />
  if (deletion.status === 403 || deletion.status === 404)
    return <Navigate replace to={'/' + deletion.status} />
  return <TicketAccess {...props} deletion={deletion} />
}

function TicketAccess({
  id,
  profile,
  edit,
  deletion,
}: TicketGateProps & { deletion: TicketDeletion }) {
  const keys = queryKeys(profile.id)
  const statusChange = useTicketStatus(id, profile)
  const priorityChange = useTicketPriority(id, profile)
  const assignment = useTicketAssignment(id, profile)
  const composer = useCommentComposer(id, profile.id)
  const access = edit ? keys.ticketEdit(id) : keys.ticketView(id)
  const query = useQuery({
    queryKey: [...access, profile.role],
    staleTime: 0,
    refetchOnWindowFocus: !edit,
    refetchOnReconnect: !edit,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<TicketResponse>('/tickets/' + id, { signal })
      if (typeof data?.id !== 'string' || data.id.toLowerCase() !== id.toLowerCase()) return 404
      const actions = ticketActions(profile, data)
      if (!actions.canView) return 404
      if (edit && !actions.canEdit) return 403
      return data
    },
  })
  if (query.isPending || query.isFetching) return <div role="status">Vérification de l’accès…</div>
  if (query.isError) {
    const status = normalizeApiError(query.error)?.status
    if (status === 403 || status === 404) return <ErrorView code={404} />
    return (
      <div>
        <Feedback
          state="error"
          message="Impossible de vérifier l’accès au ticket."
          onRetry={() => void query.refetch()}
        />
      </div>
    )
  }
  if (query.data === 404) return <ErrorView code={404} />
  if (query.data === 403) return <Navigate replace to="/403" />
  if (edit)
    return (
      <TicketFormPage key={profile.id + id} userId={profile.id} ticket={{ ...query.data, id }} />
    )
  const actions = ticketActions(profile, query.data)
  return (
    <TicketDetailPage
      composer={composer}
      priorityForm={
        actions.canManage && <PriorityForm current={query.data.priority} change={priorityChange} />
      }
      statusActions={
        actions.canManage && <StatusActions targets={actions.targets} change={statusChange} />
      }
      assignment={
        actions.canManage && (
          <AssignmentForm
            assignment={assignment}
            assignedTo={query.data.assignedTo}
            self={actions.self}
          />
        )
      }
      deletion={actions.canDelete ? deletion : undefined}
      canEdit={actions.canEdit}
      ticket={query.data}
      userId={profile.id}
    />
  )
}

function Protected({ route }: { route: (typeof routes)[number] }) {
  const profile = useContext(CurrentUser)
  const { pathname, search, hash } = useLocation()
  const { id } = useParams()
  if (id && !uuid.test(id)) return <ErrorView code={404} />
  if (!profile) return <Navigate replace to="/login" state={{ from: pathname + search + hash }} />
  if (!route.roles.includes(profile.role)) return <Navigate replace to="/403" />
  if (route.path === '/dashboard') return <DashboardPage userId={profile.id} />
  if (route.path === '/tickets') return <TicketListPage role={profile.role} userId={profile.id} />
  if (route.path === '/tickets/new') return <TicketFormPage key={profile.id} userId={profile.id} />
  if (route.path === '/profile') return <ProfilePage profile={profile} />
  if (id)
    return (
      <TicketGate
        key={[profile.id, profile.role, id, route.path].join('/')}
        id={id}
        profile={profile}
        edit={route.path.endsWith('/edit')}
      />
    )
  return <Page title={route.title} />
}

export function AppRoutes() {
  const profile = useContext(CurrentUser)
  const { state, key } = useLocation()
  const [leavingKey, setLeavingKey] = useState<string>()
  useEffect(() => onLogout(() => setLeavingKey(key)), [key])
  if (leavingKey === key) return <Navigate replace to="/login" />
  return (
    <Routes>
      <Route path="/" element={<Roadmap />} />
      <Route
        path="/login"
        element={
          profile ? <Navigate replace to={destination(state?.from, profile)} /> : <LoginPage />
        }
      />
      <Route
        path="/register"
        element={profile ? <Navigate replace to={home(profile)} /> : <RegisterPage />}
      />
      {routes.map((route) => (
        <Route key={route.path} path={route.path} element={<Protected route={route} />} />
      ))}
      <Route path="/403" element={<ErrorView code={403} />} />
      <Route path="*" element={<ErrorView code={404} />} />
    </Routes>
  )
}
