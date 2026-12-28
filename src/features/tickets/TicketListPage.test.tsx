import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { expect, test } from 'vitest'
import { createQueryClient } from '@/app/queryClient'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { TicketListPage } from './TicketListPage'

const endpoint = env.apiBasePath + '/tickets'
const userId = crypto.randomUUID()
function mount(search = '') {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={['/tickets' + search]}>
        <TicketListPage userId={userId} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

test('affiche la page du serveur avec les affectations et la date UTC', async () => {
  const id = crypto.randomUUID()
  const other = crypto.randomUUID()
  let params = ''
  server.use(
    http.get(endpoint, ({ request }) => {
      params = new URL(request.url).search
      return HttpResponse.json({
        totalElements: 23,
        items: [
          {
            id,
            title: 'Écran noir',
            status: 'IN_PROGRESS',
            priority: 'HIGH',
            createdAt: '2026-03-04T23:58:00Z',
            assignedTo: userId.toUpperCase(),
          },
          { title: 'Compte', assignedTo: null },
          { title: 'Accès', assignedTo: other },
        ],
      })
    }),
  )
  mount('?status=IN_PROGRESS&page=1&size=999&secret=test')
  expect(screen.getByText('Chargement des tickets…')).toBeVisible()
  const link = await screen.findByRole('link', { name: /Écran noir/ }, { timeout: 5000 })
  expect(link.getAttribute('href')).toContain('/tickets/' + id)
  expect(params).toBe('?status=IN_PROGRESS&page=1')
  for (const label of ['23', 'En cours', 'Haute', '4 mars 2026', 'Vous', 'Non affecté', other])
    expect(screen.getByText(label)).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Compte' })).toBeNull()
})

test('réessaie après une erreur et distingue une sélection vide', async () => {
  const user = userEvent.setup()
  server.use(
    http.get(endpoint, () => new HttpResponse(null, { status: 400 }), { once: true }),
    http.get(endpoint, () => HttpResponse.json({ items: [] })),
  )
  mount('?q=wifi')
  await user.click(await screen.findByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText('Aucun ticket pour cette sélection.')).toBeVisible()
})

test('signale une réponse sans liste', async () => {
  server.use(http.get(endpoint, () => HttpResponse.json({ items: null })))
  mount()
  expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeVisible()
})
