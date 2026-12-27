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
const all = ['CUSTOMER', 'AGENT', 'ADMIN']
const routes = [
  { path: '/tickets', title: 'Tickets', roles: all },
  { path: '/tickets/new', title: 'Nouveau ticket', roles: all },
  { path: '/profile', title: 'Mon profil', roles: all },
  { path: '/dashboard', title: 'Tableau de bord', roles: ['AGENT', 'ADMIN'] },
  { path: '/admin/users', title: 'Utilisateurs', roles: ['ADMIN'] },
  { path: '/tickets/:id', title: 'Détail du ticket', roles: all },
  { path: '/tickets/:id/edit', title: 'Modifier le ticket', roles: all },
]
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

function Page({ title, code }: { title: string; code?: number }) {
  const profile = useContext(CurrentUser)
  return (
    <div>
      <title>{title + ' · ' + env.appName}</title>
      <Card className={profile ? 'p-6 sm:p-10' : 'mx-auto max-w-xl p-6 sm:p-10'}>
        {code && <span className="font-mono text-sm text-muted-foreground">{code}</span>}
        <h1>{title}</h1>
        {!code && (
          <p className="wrap-anywhere">
            Bienvenue, {profile?.name}. Cette page est en cours de préparation.
          </p>
        )}
        <Button asChild variant="secondary" className="mt-6">
          <Link to={code && profile ? home(profile) : '/'}>
            {code && profile ? 'Retour à mon espace' : 'Plan de développement'}
          </Link>
        </Button>
      </Card>
    </div>
  )
}

function TicketGate({
  id,
  profile,
  edit,
  title,
}: {
  id: string
  profile: Profile
  edit: boolean
  title: string
}) {
  const query = useQuery({
    queryKey: [...queryKeys(profile.id).ticket(id), 'access', profile.role, edit],
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<TicketResponse>('/tickets/' + id, { signal })
      if (typeof data?.id !== 'string' || data.id.toLowerCase() !== id.toLowerCase()) return 404
      if (profile.role === 'CUSTOMER') {
        if (data.createdBy !== profile.id) return 404
        if (edit && data.status !== 'OPEN') return 403
      }
      return 200
    },
  })
  if (query.isPending || query.isFetching) return <div role="status">Vérification de l’accès…</div>
  const status = query.isError ? normalizeApiError(query.error)?.status : query.data
  if (status === 404) return <Page code={404} title="Page introuvable" />
  if (status === 403) return <Navigate replace to="/403" />
  if (status !== 200)
    return (
      <div>
        <Feedback
          state="error"
          message="Impossible de vérifier l’accès au ticket."
          onRetry={() => void query.refetch()}
        />
      </div>
    )
  return <Page title={title} />
}

function Protected({ route }: { route: (typeof routes)[number] }) {
  const profile = useContext(CurrentUser)
  const { pathname, search, hash } = useLocation()
  const { id } = useParams()
  if (id && !uuid.test(id)) return <Page code={404} title="Page introuvable" />
  if (!profile) return <Navigate replace to="/login" state={{ from: pathname + search + hash }} />
  if (!route.roles.includes(profile.role)) return <Navigate replace to="/403" />
  if (id)
    return (
      <TicketGate
        id={id}
        profile={profile}
        edit={route.path.endsWith('/edit')}
        title={route.title}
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
      <Route path="/403" element={<Page code={403} title="Accès interdit" />} />
      <Route path="*" element={<Page code={404} title="Page introuvable" />} />
    </Routes>
  )
}
