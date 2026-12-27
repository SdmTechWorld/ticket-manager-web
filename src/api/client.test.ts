import contract from '../../openapi/ticket-manager.json'
import axios, { type AxiosAdapter } from 'axios'
import { http, HttpResponse } from 'msw'
import { afterEach, expect, test, vi } from 'vitest'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { api, setAccessToken } from './client'

afterEach(() => setAccessToken(null))

function probe(token: string) {
  const adapter: AxiosAdapter = async (config) => {
    const header = config.headers.get('Authorization')
    return {
      config,
      headers: {},
      status: 200,
      statusText: 'OK',
      data: { present: header !== undefined, valid: header === 'Bearer ' + token },
    }
  }
  return adapter
}

test('le client utilise le jeton courant et nettoie la configuration retournée', async () => {
  const token = crypto.randomUUID()
  const adapter = probe(token)
  expect((await api.get('/tickets', { adapter })).data.present).toBe(false)
  setAccessToken(token)
  for (const [method, url] of [
    ['get', 'auth/me'],
    ['get', '/tickets?page=2'],
    ['post', '/tickets/123/comments'],
    ['patch', '/users/123/role'],
    ['get', '/dashboard/stats'],
  ]) {
    const response = await api.request({ method, url, adapter })
    expect(response.data.valid).toBe(true)
    expect(response.config.headers.has('Authorization')).toBe(false)
  }
  setAccessToken(null)
  expect((await api.get('/tickets', { adapter })).data.present).toBe(false)
})

test.each([
  '/auth/login?next=/tickets',
  '/auth/register',
  '/tickets/../auth/login',
  '/tickets/%2e%2e/auth/login',
  'https://example.org/tickets',
  '//example.org/tickets',
  '/other',
])('aucun en-tête sur %s', async (url) => {
  const token = crypto.randomUUID()
  setAccessToken(token)
  const response = await api.request({
    url,
    method: url.startsWith('/auth/') ? 'post' : 'get',
    headers: { authorization: 'obsolete' },
    adapter: probe(token),
  })
  expect(response.data.present).toBe(false)
})

test('un changement de base ne reçoit pas le JWT', async () => {
  const token = crypto.randomUUID()
  setAccessToken(token)
  const response = await api.get('/tickets', {
    baseURL: 'https://example.org',
    adapter: probe(token),
  })
  expect(response.data.present).toBe(false)
})

test('seul un 401 de la session active invalide son jeton', async () => {
  const token = crypto.randomUUID()
  setAccessToken(token)
  const adapter = probe(token)
  server.use(
    http.post(env.apiBasePath + '/auth/login', () => new HttpResponse(null, { status: 401 })),
    http.get(env.apiBasePath + '/users', () => new HttpResponse(null, { status: 403 })),
    http.get(env.apiBasePath + '/auth/me', () => new HttpResponse(null, { status: 401 })),
  )
  await expect(api.post('/auth/login')).rejects.toMatchObject({ response: { status: 401 } })
  await expect(api.get('/users')).rejects.toMatchObject({ response: { status: 403 } })
  expect((await api.get('/tickets', { adapter })).data.valid).toBe(true)
  await expect(api.get('/auth/me')).rejects.toMatchObject({ response: { status: 401 } })
  expect((await api.get('/tickets', { adapter })).data.present).toBe(false)
})

test('un 401 tardif préserve la nouvelle session', async () => {
  const token = crypto.randomUUID()
  setAccessToken(crypto.randomUUID())
  server.use(
    http.get(env.apiBasePath + '/auth/me', () => {
      setAccessToken(token)
      return new HttpResponse(null, { status: 401 })
    }),
  )
  await expect(api.get('/auth/me')).rejects.toMatchObject({ response: { status: 401 } })
  expect((await api.get('/tickets', { adapter: probe(token) })).data.valid).toBe(true)
})

test('une annulation reste identifiable et conserve la session', async () => {
  const token = crypto.randomUUID()
  setAccessToken(token)
  const adapter = vi.fn(probe(token))
  const error = await api
    .get('/tickets', { signal: AbortSignal.abort(), adapter })
    .catch((e: unknown) => e)
  expect(axios.isCancel(error)).toBe(true)
  expect(adapter).not.toHaveBeenCalled()
  expect((await api.get('/tickets', { adapter })).data.valid).toBe(true)
})

test('les règles Bearer couvrent chaque opération OpenAPI', async () => {
  const token = crypto.randomUUID()
  setAccessToken(token)
  for (const [path, operations] of Object.entries(contract.paths)) {
    const url = path.slice('/api/v1'.length).replace('{id}', crypto.randomUUID())
    for (const [method, operation] of Object.entries(operations)) {
      const response = await api.request({ method, url, adapter: probe(token) })
      const protectedOperation = operation.security.some((scheme: object) => 'bearerAuth' in scheme)
      expect(response.data.present, method + ' ' + path).toBe(protectedOperation)
    }
  }
})

test('une annulation après envoi ne déclenche aucune nouvelle tentative', async () => {
  const controller = new AbortController()
  const token = crypto.randomUUID()
  setAccessToken(token)
  const handler = vi.fn(() => {
    controller.abort()
    return HttpResponse.json({})
  })
  server.use(http.get(env.apiBasePath + '/tickets', handler))
  const error = await api.get('/tickets', { signal: controller.signal }).catch((e: unknown) => e)
  expect(axios.isCancel(error)).toBe(true)
  expect(handler).toHaveBeenCalledOnce()
  expect((await api.get('/tickets', { adapter: probe(token) })).data.valid).toBe(true)
})
