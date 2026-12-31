import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { UserPage, UserResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Feedback } from '@/components/ui/feedback'
import { Pagination } from '@/components/ui/pagination'
import { Table } from '@/components/ui/table'
import { env } from '@/config/env'
import { roles } from '@/features/auth/roles'
import { refreshProfile } from '@/features/auth/session'

import { RoleDialog } from './RoleDialog'
import { useRoleChange } from './useRoleChange'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })

function UserRow({
  user,
  userId,
  change,
}: {
  user: UserResponse
  userId: string
  change: ReturnType<typeof useRoleChange>
}) {
  const { name, email, role, createdAt } = user
  const created = typeof createdAt === 'string' ? Date.parse(createdAt) : NaN
  return (
    <tr className="max-md:grid max-md:rounded-xl max-md:border max-md:p-4 max-md:[&_td]:p-1">
      <td className="font-semibold wrap-anywhere">
        {typeof name === 'string' && name.trim() ? name : 'Nom indisponible'}
      </td>
      <td className="wrap-anywhere">
        {typeof email === 'string' && email.trim() ? email : 'Adresse indisponible'}
      </td>
      <td>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={role === 'ADMIN' ? 'info' : role === 'AGENT' ? 'success' : 'neutral'}>
            {typeof role === 'string' && Object.hasOwn(roles, role) ? roles[role] : 'Rôle inconnu'}
          </Badge>
          <RoleDialog
            user={user}
            userId={userId}
            pending={change.isPending}
            submit={change.mutate}
          />
        </div>
      </td>
      <td className="text-muted-foreground">
        {Number.isFinite(created) ? (
          <>
            <span aria-hidden className="md:hidden">
              Créé le{' '}
            </span>
            <time dateTime={createdAt}>{dateFormat.format(created)}</time>
          </>
        ) : (
          'Date indisponible'
        )}
      </td>
    </tr>
  )
}

export default function UserListPage({ userId }: { userId: string }) {
  const client = useQueryClient()
  const change = useRoleChange(userId)
  const keys = queryKeys(userId)
  const [page, setPage] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (change.isSuccess || change.isError) heading.current?.focus()
  }, [change.isSuccess, change.isError])
  const params = { page, size: 20 }
  const query = useQuery({
    queryKey: keys.users(params),
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data } = await api.get<UserPage>('/users', { params, signal })
      if (
        !Array.isArray(data?.items) ||
        data.items.some((user) => !user || typeof user !== 'object' || Array.isArray(user))
      )
        throw new Error('Liste invalide')
      return { ...data, items: data.items }
    },
  })
  const forbidden = query.isError && normalizeApiError(query.error)?.status === 403
  useEffect(() => {
    if (!forbidden) return
    client.removeQueries({ queryKey: queryKeys(userId).userLists })
    void refreshProfile(client, userId)
  }, [client, forbidden, userId])
  if (forbidden || (change.isError && normalizeApiError(change.error)?.status === 403))
    return <Navigate replace to="/403" />
  const total = query.data?.totalElements
  const pages =
    query.data?.totalPages ??
    (typeof total === 'number' ? Math.ceil(total / params.size) : undefined)
  const loading = query.isPending || query.isFetching || query.isPaused
  return (
    <>
      <title>{'Utilisateurs · ' + env.appName}</title>
      <Breadcrumbs title="Utilisateurs" />
      <h1 ref={heading} tabIndex={-1} className="mb-6">
        Utilisateurs
      </h1>
      {change.isPending && (
        <p role="status" className="mb-4">
          Modification du rôle…
        </p>
      )}
      {change.isSuccess && (
        <p role="status" className="mb-4">
          Rôle mis à jour.
        </p>
      )}
      {change.isError && (
        <p role="alert" className="mb-4 text-destructive">
          Impossible de modifier le rôle. Vérifiez le compte et réessayez.
        </p>
      )}
      {loading ? (
        <Feedback
          state="loading"
          message={query.isPaused ? 'En attente de connexion…' : 'Chargement des utilisateurs…'}
        />
      ) : query.isError ? (
        <Feedback
          state="error"
          message="Impossible de charger les utilisateurs."
          onRetry={() => void query.refetch()}
        />
      ) : !query.data.items.length ? (
        <Feedback state="empty" message="Aucun utilisateur à afficher." />
      ) : (
        <Feedback state="idle" />
      )}
      {!loading && query.isSuccess && query.data.items.length > 0 && (
        <Card aria-label="Comptes" className="p-3 md:p-5">
          <Table caption="Liste des utilisateurs" className="max-md:block md:table-fixed">
            <thead className="max-md:sr-only">
              <tr>
                <th scope="col">Nom</th>
                <th scope="col" className="md:w-[32%]">
                  Adresse e-mail
                </th>
                <th scope="col">Rôle</th>
                <th scope="col">Compte créé le</th>
              </tr>
            </thead>
            <tbody className="max-md:grid max-md:gap-3">
              {query.data.items.map((user, index) => (
                <UserRow key={user.id ?? index} user={user} userId={userId} change={change} />
              ))}
            </tbody>
          </Table>
        </Card>
      )}
      {!loading && query.isSuccess && !change.isPending && (
        <Pagination
          label="Pagination des utilisateurs"
          page={page}
          pages={pages}
          empty={!query.data.items.length}
          goToPage={(index) => {
            change.reset()
            setPage(index)
            heading.current?.focus()
          }}
        />
      )}
    </>
  )
}
