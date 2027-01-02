// @vitest-environment-options {"url":"https://localhost/"}
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { http, HttpResponse } from 'msw'
import { server } from '@/test/server'
import { getSessionUserId, setAccessToken, api } from '@/api/client'
import { createQueryClient } from '@/app/queryClient'
import { queryKeys } from '@/api/queryKeys'
import { renewSession, sessionChecking, signOut } from './renewal'

vi.mock('@/config/env', () => ({ env: { apiBasePath: '/api/v1', sessionRenewal: true } }))

const id = crypto.randomUUID()
const profile = { id, role: 'ADMIN', email: 'test@example.org', name: 'Alice' }
const refresh = '/api/v1/auth/refresh'
const me = '/api/v1/auth/me'
const token = () =>
  [
    crypto.randomUUID(),
    btoa(JSON.stringify({ sub: id, exp: Math.floor(Date.now() / 1000) + 900 })),
    crypto.randomUUID(),
  ].join('.')
const client = createQueryClient()
beforeEach(() => {
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: (_name: string, fn: () => unknown) => fn() },
  })
})
afterEach(() => {
  setAccessToken(null)
  localStorage.clear()
  vi.restoreAllMocks()
})

test('regroupe les rotations et attend le profil avant de publier le compte', async () => {
  const accessToken = token()
  let authorized = false
  const rotate = vi.fn(() => HttpResponse.json({ accessToken }))
  server.use(
    http.post(refresh, ({ request }) => {
      if (request.headers.has('authorization') || request.headers.get('x-session') !== '1')
        return HttpResponse.error()
      return rotate()
    }),
    http.get(me, ({ request }) => {
      authorized =
        request.headers.get('authorization') === 'Bearer ' + accessToken &&
        !getSessionUserId() &&
        sessionChecking()
      return HttpResponse.json(profile)
    }),
  )
  await Promise.all([renewSession(client), renewSession(client)])
  expect(rotate).toHaveBeenCalledOnce()
  expect(authorized).toBe(true)
  expect(sessionChecking()).toBe(false)
  expect(getSessionUserId()).toBe(id)
  expect(JSON.stringify(localStorage).includes(accessToken)).toBe(false)
})

test('au retour dans l’onglet, anticipe exp et purge les données administrateur après rétrogradation', async () => {
  let role = 'ADMIN'
  server.use(
    http.post(refresh, () => HttpResponse.json({ accessToken: token() })),
    http.get(me, () => HttpResponse.json({ ...profile, role })),
  )
  await renewSession(client)
  const keys = queryKeys(id)
  client.setQueryData(keys.tickets(), ['privé'])
  role = 'CUSTOMER'
  const now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now + 841000)
  window.dispatchEvent(new Event('focus'))
  await vi.waitFor(() => expect(client.getQueryData(keys.me)).toMatchObject({ role }))
  expect(client.getQueryData(keys.tickets())).toBeUndefined()
})

test('un 401 ne rejoue pas la mutation, une rotation refusée ferme la session', async () => {
  const denied = vi.fn(() => new HttpResponse(null, { status: 401 }))
  server.use(
    http.post(refresh, () => HttpResponse.json({ accessToken: token() })),
    http.get(me, () => HttpResponse.json(profile)),
  )
  await renewSession(client)
  server.use(http.post(refresh, denied), http.post('/api/v1/tickets', denied))
  await expect(api.post('/tickets', {})).rejects.toMatchObject({ response: { status: 401 } })
  await vi.waitFor(() => expect(sessionChecking()).toBe(false))
  expect(denied).toHaveBeenCalledTimes(2)
  expect(getSessionUserId()).toBeNull()
  expect(client.getQueryData(queryKeys(id).me)).toBeUndefined()
})

test('une déconnexion empêche une restauration tardive et un rechargement automatique', async () => {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  const read = vi.fn(async () => {
    await promise
    return HttpResponse.json(profile)
  })
  const revoke = vi.fn(() => new HttpResponse(null, { status: 204 }))
  server.use(
    http.post(refresh, () => HttpResponse.json({ accessToken: token() })),
    http.get(me, read),
    http.post('/api/v1/auth/logout', revoke),
  )
  const restoring = renewSession(client)
  await vi.waitFor(() => expect(read).toHaveBeenCalledOnce())
  signOut()
  release()
  await restoring
  await renewSession(client)
  await vi.waitFor(() => expect(revoke).toHaveBeenCalledOnce())
  expect(read).toHaveBeenCalledOnce()
  expect(getSessionUserId()).toBeNull()
})

test('un profil incohérent ne donne jamais accès aux routes privées', async () => {
  server.use(
    http.post(refresh, () => HttpResponse.json({ accessToken: token() })),
    http.get(me, () => HttpResponse.json({ ...profile, id: crypto.randomUUID() })),
  )
  await renewSession(client)
  expect(getSessionUserId()).toBeNull()
  expect(sessionChecking()).toBe(false)
})

test('un second refus après reprise ne déclenche pas une boucle de rotations', async () => {
  const rotate = vi.fn(() => HttpResponse.json({ accessToken: token() }))
  server.use(
    http.post(refresh, rotate),
    http.get(me, () => HttpResponse.json(profile)),
    http.get('/api/v1/tickets', () => new HttpResponse(null, { status: 401 })),
  )
  await renewSession(client)
  for (let i = 0; i < 2; i++) {
    await expect(api.get('/tickets')).rejects.toMatchObject({ response: { status: 401 } })
    await vi.waitFor(() => expect(sessionChecking()).toBe(false))
  }
  expect(rotate).toHaveBeenCalledTimes(2)
  expect(getSessionUserId()).toBeNull()
})
