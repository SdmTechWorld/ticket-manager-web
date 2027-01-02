import axios from 'axios'
import { env } from '@/config/env'

export const api = axios.create({
  baseURL: env.apiBasePath,
  allowAbsoluteUrls: false,
})

let accessToken: string | null = null

let sessionVersion = 0
let deadline = Infinity
let renew: ((expired: boolean) => void) | undefined
let renewAt = Infinity
let earlyTimer: ReturnType<typeof setTimeout> | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let clearCache: (() => void) | undefined
const requestVersions = new WeakMap<object, number>()
const logoutListeners = new Set<() => void>()

export function onLogout(listener: () => void) {
  logoutListeners.add(listener)
  return () => {
    logoutListeners.delete(listener)
  }
}

export function logout() {
  const active = userId !== null
  setAccessToken(null)
  if (active) logoutListeners.forEach((listener) => listener())
}

function checkExpiration() {
  if (Date.now() >= deadline) handleExpiry()
  else if (Date.now() >= renewAt) renew?.(false)
}

function handleExpiry() {
  if (renew && userId) renew(true)
  else logout()
}

let userId: string | null = null
const listeners = new Set<() => void>()

export function subscribeSession(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSessionUserId() {
  return userId
}

function publishIdentity(id: string | null) {
  userId = id
  listeners.forEach((listener) => listener())
}

export function setAccessToken(token: string | null) {
  clearTimeout(timer)
  clearTimeout(earlyTimer)
  renewAt = Infinity
  renew = undefined
  window.removeEventListener('focus', checkExpiration)
  document.removeEventListener('visibilitychange', checkExpiration)
  deadline = Infinity
  sessionVersion++
  accessToken = token
  clearCache?.()
  clearCache = undefined
  publishIdentity(null)
}

export function beginSession(
  token: string,
  expiresAt: number,
  clear: () => void,
  renewal?: (expired: boolean) => void,
  preserve = false,
) {
  if (preserve) {
    clearTimeout(timer)
    clearTimeout(earlyTimer)
    accessToken = token
    sessionVersion++
  } else setAccessToken(token)
  renew = renewal
  const version = sessionVersion
  deadline = expiresAt
  clearCache = clear
  function schedule() {
    if (sessionVersion !== version) return
    const remaining = deadline - Date.now()
    if (remaining <= 0) handleExpiry()
    else timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647))
  }
  window.addEventListener('focus', checkExpiration)
  document.addEventListener('visibilitychange', checkExpiration)
  schedule()
  if (renewal) {
    const lifetime = expiresAt - Date.now()
    renewAt = expiresAt - Math.min(60_000, lifetime / 5)
    earlyTimer = setTimeout(
      checkExpiration,
      Math.min(Math.ceil(renewAt - Date.now()), 2_147_483_647),
    )
  }
  // Une réponse tardive ne doit jamais activer ou effacer une autre session.
  return {
    current: () => version === sessionVersion,
    confirm(id: string) {
      if (version === sessionVersion && accessToken) publishIdentity(id)
    },
  }
}

// Accepter uniquement les chemins relatifs connus, sans segment encodé ou traversée.
const protectedRoutes: Record<string, RegExp> = {
  get: /^\/(?:auth\/me|dashboard\/stats|users|agents|tickets(?:\/[\w-]+(?:\/comments)?)?)$/,
  post: /^\/tickets(?:\/[\w-]+\/comments)?$/,
  put: /^\/tickets\/[\w-]+$/,
  delete: /^\/tickets\/[\w-]+$/,
  patch: /^\/(?:tickets\/[\w-]+\/(?:assign|status|priority)|users\/[\w-]+\/role)$/,
}

api.interceptors.request.use(
  (config) => {
    checkExpiration()
    config.headers.delete('Authorization')
    delete config.auth
    const path = '/' + (config.url ?? '').split(/[?#]/, 1)[0].replace(/^\//, '')
    const route = protectedRoutes[config.method ?? '']
    if (
      accessToken &&
      config.baseURL === env.apiBasePath &&
      route instanceof RegExp &&
      route.test(path)
    ) {
      requestVersions.set(config, sessionVersion)
      config.headers.set('Authorization', 'Bearer ' + accessToken)
    }
    return config
  },
  undefined,
  { synchronous: true },
)

api.interceptors.response.use(
  (response) => {
    response.config.headers.delete('Authorization')
    return response
  },
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const headers = error.config?.headers
      if (
        error.response?.status === 401 &&
        accessToken &&
        error.config &&
        requestVersions.get(error.config) === sessionVersion &&
        headers?.get('Authorization') === 'Bearer ' + accessToken
      ) {
        handleExpiry()
      }
      headers?.delete('Authorization')
    }
    throw error
  },
)
