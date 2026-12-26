import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { env } from '@/config/env'
import { server } from './server'

const tickets = env.apiBasePath + '/tickets'

test('MSW simule une page vide sans serveur Spring', async () => {
  const page = { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }
  server.use(http.get(tickets, () => HttpResponse.json(page)))
  const response = await fetch(tickets)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual(page)
})

test('les simulations du test précédent sont supprimées avant le prochain appel', async () => {
  expect(server.listHandlers()).toHaveLength(0)
  server.use(
    http.get(tickets, () =>
      HttpResponse.json(
        { status: 401, title: 'Unauthorized' },
        {
          status: 401,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      ),
    ),
  )
  const response = await fetch(tickets)
  expect(response.status).toBe(401)
  expect(response.headers.get('content-type')).toContain('application/problem+json')
})
