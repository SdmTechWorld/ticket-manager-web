import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer } from 'vite'
import { publicConfig } from '../src/config/public.ts'

test('les valeurs par défaut ne nécessitent aucun fichier .env', () => {
  const defaults = { sessionRenewal: false, appName: 'Ticket Manager', apiBasePath: '/api/v1' }
  assert.deepEqual(publicConfig({}), defaults)
  assert.deepEqual(publicConfig({ VITE_APP_NAME: ' ', VITE_API_BASE_PATH: '' }), defaults)
})

test('normalise les valeurs et limite la configuration aux paramètres publics', () => {
  assert.deepEqual(
    publicConfig({
      VITE_APP_NAME: ' Assistance ',
      VITE_API_BASE_PATH: '/api/v2/',
      PRIVATE_SETTING: 'ignored',
      VITE_OTHER: 'ignored',
    }),
    { sessionRenewal: false, appName: 'Assistance', apiBasePath: '/api/v2' },
  )
})

test('refuse les origines externes et les chemins ambigus', () => {
  for (const path of [
    'https://example.org/api/v1',
    '//example.org',
    '/api/../admin',
    '/api/v1?x=1',
    '/api/%2F',
    '/api//v1',
  ]) {
    assert.throws(() => publicConfig({ VITE_API_BASE_PATH: path }), /VITE_API_BASE_PATH/)
  }
})

test('Vite résout la configuration publique via @/', async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const { env } = await server.ssrLoadModule('@/config/env')
    assert.ok(env.appName)
    assert.match(env.apiBasePath, /^\/api\//)
  } finally {
    await server.close()
  }
})

test('active le renouvellement uniquement sur demande explicite', () => {
  assert.equal(publicConfig({ VITE_SESSION_RENEWAL: 'true' }).sessionRenewal, true)
  assert.equal(publicConfig({ VITE_SESSION_RENEWAL: 'false' }).sessionRenewal, false)
})
