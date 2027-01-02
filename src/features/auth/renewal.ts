import axios from 'axios'
import type { QueryClient } from '@tanstack/react-query'
import { api, beginSession, getSessionUserId, logout, setAccessToken } from '@/api/client'
import type {
  LoginRequestWritable,
  LoginResponse,
  RefreshResponse,
  CurrentUserResponse,
} from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { env } from '@/config/env'
import { tokenIdentity, validatedProfile, type Profile } from './session'

const marker = 'ticket-manager.session-state'
const headers = { 'X-Session': '1' }
const transport = axios.create({
  baseURL: env.apiBasePath,
  timeout: 15000,
  allowAbsoluteUrls: false,
})
let generation = 0
let pending: Promise<void> | undefined
let checking = env.sessionRenewal
const listeners = new Set<() => void>()

export function sessionChecking() {
  return checking
}
export function watchChecking(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
function block(value: boolean) {
  checking = value
  listeners.forEach((listener) => listener())
}

// Le verrou couvre la réponse Set-Cookie, y compris entre onglets.
async function exclusive<T>(operation: () => Promise<T>) {
  if (location.protocol !== 'https:' || !navigator.locks)
    throw new Error('HTTPS et Web Locks requis')
  return navigator.locks.request(marker, operation)
}

function invalidate() {
  generation++
  pending = undefined
  logout()
  block(false)
}

export function observeTabs() {
  function changed(event: StorageEvent) {
    if (event.key === marker && event.newValue === localStorage.getItem(marker)) invalidate()
  }
  window.addEventListener('storage', changed)
  return () => window.removeEventListener('storage', changed)
}

export async function requestLogin(body: LoginRequestWritable, signal: AbortSignal) {
  if (!env.sessionRenewal) return api.post<LoginResponse>('/auth/login', body, { signal })
  const version = ++generation
  return exclusive(async () => {
    signal.throwIfAborted()
    if (version !== generation) throw new axios.CanceledError()
    const response = await transport.post<LoginResponse>('/auth/login', body, { headers, signal })
    if (version !== generation) throw new axios.CanceledError()
    // Ce marqueur public ne contient ni identité ni jeton.
    localStorage.setItem(marker, crypto.randomUUID())
    return response
  })
}

export function signOut() {
  invalidate()
  if (!env.sessionRenewal) return
  // Ne jamais restaurer une session dont la révocation réseau a échoué.
  localStorage.setItem(marker, 'signed-out')
  void exclusive(async () => {
    if (localStorage.getItem(marker) === 'signed-out')
      await transport.post('/auth/logout', null, { headers })
  }).catch(() => {
    window.alert('Déconnexion locale effectuée. La révocation sur le serveur a échoué.')
  })
}

export function renewSession(client: QueryClient, expired = true) {
  const previous = getSessionUserId()
  if (expired) {
    block(true)
    if (previous) setAccessToken(null)
  }
  if (pending) return pending
  const version = generation
  const run = async () => {
    const state = localStorage.getItem(marker)
    if (state === 'signed-out') {
      logout()
      return
    }
    const current = () => generation === version && localStorage.getItem(marker) === state
    const result = await exclusive(async () => {
      if (!current()) return
      return transport.post<RefreshResponse>('/auth/refresh', null, { headers })
    })
    if (!current() || !result) return
    const token = result.data?.accessToken
    if (result.status !== 200 || !token) throw new Error('Session invalide')
    const { sub, expiresAt } = tokenIdentity(token, result.data.expiresIn)
    if (previous && previous.toLowerCase() !== sub.toLowerCase()) throw new Error('Compte remplacé')
    // Le nouveau JWT ne devient actif qu’après validation du profil.
    const { data, status } = await transport.get<CurrentUserResponse>('/auth/me', {
      headers: { Authorization: 'Bearer ' + token },
    })
    if (!current()) return
    const profile = validatedProfile(data, status, sub)
    if (Date.now() >= expiresAt) throw new Error('Session expirée')
    const key = queryKeys(profile.id).me
    const preserve =
      getSessionUserId() === profile.id && client.getQueryData<Profile>(key)?.role === profile.role
    // Un nouveau 401 après une reprise forcée ne doit pas remonter les routes en boucle.
    const recovered = expired && previous !== null
    const session = beginSession(
      token,
      expiresAt,
      () => client.clear(),
      (hard) => {
        if (hard && recovered && Date.now() < expiresAt) logout()
        else void renewSession(client, hard)
      },
      preserve,
    )
    client.setQueryData(key, profile)
    session.confirm(profile.id)
  }
  pending = run()
    .catch(() => {
      if (version === generation) logout()
    })
    .finally(() => {
      if (version === generation) {
        pending = undefined
        block(false)
      }
    })
  return pending
}
