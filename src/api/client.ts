import axios from 'axios'
import { env } from '@/config/env'

export const api = axios.create({
  baseURL: env.apiBasePath,
  allowAbsoluteUrls: false,
})

let accessToken: string | null = null

let sessionVersion = 0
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
  sessionVersion++
  accessToken = token
  publishIdentity(null)
}

export function beginSession(token: string) {
  setAccessToken(token)
  const version = sessionVersion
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
  get: /^\/(?:auth\/me|dashboard\/stats|users|tickets(?:\/[\w-]+(?:\/comments)?)?)$/,
  post: /^\/tickets(?:\/[\w-]+\/comments)?$/,
  put: /^\/tickets\/[\w-]+$/,
  delete: /^\/tickets\/[\w-]+$/,
  patch: /^\/(?:tickets\/[\w-]+\/(?:assign|status|priority)|users\/[\w-]+\/role)$/,
}

api.interceptors.request.use(
  (config) => {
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
        headers?.get('Authorization') === 'Bearer ' + accessToken
      ) {
        setAccessToken(null)
      }
      headers?.delete('Authorization')
    }
    throw error
  },
)
