import { uuid } from '@/lib/uuid'
import { skipToken, useQuery, type QueryClient } from '@tanstack/react-query'
import { jwtDecode } from 'jwt-decode'
import { useSyncExternalStore } from 'react'
import { api, beginSession, getSessionUserId, setAccessToken, subscribeSession } from '@/api/client'
import type { CurrentUserResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'

export type Profile = Required<Pick<CurrentUserResponse, 'id' | 'email' | 'name' | 'role'>> &
  Pick<CurrentUserResponse, 'createdAt'>

export function tokenIdentity(token: string, expiresIn?: number) {
  // Seul le serveur valide le JWT. Son sujet sert à contrôler la cohérence du profil.
  const { sub, exp } = jwtDecode(token)
  if (typeof sub !== 'string' || !uuid.test(sub)) throw new Error('Identifiant invalide')
  const expiresAt = exp === undefined ? Date.now() + (expiresIn ?? 900) * 1000 : exp * 1000
  if (
    (exp !== undefined && typeof exp !== 'number') ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  )
    throw new Error('Session expirée')
  return { sub, expiresAt }
}

export async function loadSession(
  client: QueryClient,
  token: string,
  signal: AbortSignal,
  expiresIn?: number,
  renew?: (expired: boolean) => void,
) {
  signal.throwIfAborted()

  const { sub, expiresAt } = tokenIdentity(token, expiresIn)
  const session = beginSession(token, expiresAt, () => client.clear(), renew)
  try {
    const { data, status } = await api.get<CurrentUserResponse>('/auth/me', { signal })
    signal.throwIfAborted()
    if (!session.current() || Date.now() >= expiresAt) throw new Error('Session remplacée')
    const profile = validatedProfile(data, status, sub)
    const id = profile.id
    client.setQueryData(queryKeys(id).me, profile)
    session.confirm(id)
  } catch (error) {
    if (session.current()) setAccessToken(null)
    throw error
  }
}

export function useSessionProfile() {
  const id = useSyncExternalStore(subscribeSession, getSessionUserId)
  const { data } = useQuery<Profile>({
    queryKey: id ? queryKeys(id).me : ['anonymous'],
    queryFn: skipToken,
  })
  return id ? data : null
}

export function validatedProfile(data: CurrentUserResponse, status: number, sub: string): Profile {
  const { id, name, email, role, createdAt } = data ?? {}
  if (
    status !== 200 ||
    typeof id !== 'string' ||
    id.toLowerCase() !== sub.toLowerCase() ||
    typeof name !== 'string' ||
    !name.trim() ||
    typeof email !== 'string' ||
    !email.trim() ||
    (role !== 'CUSTOMER' && role !== 'AGENT' && role !== 'ADMIN')
  ) {
    throw new Error('Profil invalide')
  }
  return {
    id,
    name,
    email,
    role,
    ...(typeof createdAt === 'string' && { createdAt }),
  }
}

export async function refreshProfile(client: QueryClient, userId: string) {
  if (getSessionUserId() !== userId) return
  const keys = queryKeys(userId)
  const previous = client.getQueryData<Profile>(keys.me)
  try {
    const { data, status } = await api.get<CurrentUserResponse>('/auth/me')
    const profile = validatedProfile(data, status, userId)
    if (getSessionUserId() === userId && client.getQueryData(keys.me) === previous)
      client.setQueryData(keys.me, { ...profile, id: userId })
  } catch {
    // Une erreur 401 est déjà traitée par le client HTTP.
  }
}

// Les clés des données privées dépendent du compte, mais pas de son rôle.
// Purger avant la relecture, même si celle-ci échoue ou tarde à répondre.
export function refreshPermissions(client: QueryClient, userId: string) {
  const keys = queryKeys(userId)
  const profileQuery = client.getQueryCache().find({ queryKey: keys.me })
  client.removeQueries({
    queryKey: keys.root,
    predicate: (query) => query !== profileQuery,
  })
  return refreshProfile(client, userId)
}
