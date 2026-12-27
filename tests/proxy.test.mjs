import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { createServer as createVite } from 'vite'

test('Axios et Vite préservent le chemin, les paramètres et les erreurs API', async (t) => {
  const requests = []
  const backend = createServer((req, res) => {
    requests.push(req.url)
    res.writeHead(req.url.endsWith('/absent') ? 404 : 200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ path: req.url }))
  })
  backend.listen(0, '127.0.0.1')
  await once(backend, 'listening')
  t.after(() => backend.close())
  const vite = await createVite({
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    plugins: [
      {
        name: 'backend-de-test',
        config(config) {
          assert.equal(config.server.proxy['/api/'], 'http://localhost:8080')
          config.server.proxy['/api/'] = 'http://127.0.0.1:' + backend.address().port
        },
      },
    ],
  })
  t.after(() => vite.close())
  await vite.listen()
  const origin = 'http://127.0.0.1:' + vite.httpServer.address().port
  const { api } = await vite.ssrLoadModule('@/api/client')
  const { env } = await vite.ssrLoadModule('@/config/env')
  const query = '/tickets?q=a%2Bb%20c&sort=createdAt,desc&page=0'
  const expected = env.apiBasePath + query
  assert.equal(api.getUri({ url: query }), expected)
  // Node requiert une origine explicite pour les appels HTTP relatifs.
  const options = { baseURL: origin + api.defaults.baseURL, proxy: false }
  const response = await api.get(query, options)
  assert.equal(response.data.path, expected)
  await assert.rejects(api.get('/tickets/absent', options), (error) => {
    assert.equal(error.response.status, 404)
    assert.equal(error.response.data.path, env.apiBasePath + '/tickets/absent')
    return true
  })
  await fetch(origin + '/apiary', { headers: { accept: 'text/html' } })
  assert.deepEqual(requests, [expected, env.apiBasePath + '/tickets/absent'])
})
