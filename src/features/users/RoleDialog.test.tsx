import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test } from 'vitest'
import { beginSession, setAccessToken } from '@/api/client'
import { queryKeys } from '@/api/queryKeys'
import { AppRoutes } from '@/app/AppRoutes'
import { createQueryClient } from '@/app/queryClient'
import { env } from '@/config/env'
import { SessionProvider } from '@/features/auth/SessionProvider'
import { server } from '@/test/server'

const admin = {
  id: crypto.randomUUID(),
  name: 'Camille',
  email: 'camille@example.org',
  role: 'ADMIN',
}
const other = {
  id: crypto.randomUUID(),
  name: 'Alice',
  email: 'alice@example.org',
  role: 'CUSTOMER',
}
const keys = queryKeys(admin.id)
const users = env.apiBasePath + '/users'
const me = env.apiBasePath + '/auth/me'

afterEach(() => {
  cleanup()
  setAccessToken(null)
})

function visit() {
  const client = createQueryClient()
  beginSession(crypto.randomUUID(), Date.now() + 60000, () => client.clear()).confirm(admin.id)
  client.setQueryData(keys.me, admin)
  client.setQueryData(keys.dashboard, {})
  render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <MemoryRouter initialEntries={['/admin/users']}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </QueryClientProvider>,
  )
  return client
}
async function choose(target = 'AGENT') {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /Changer le rôle de/ }))
  expect(screen.getByRole('button', { name: 'Confirmer le changement' })).toBeDisabled()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Nouveau rôle' }), target)
  return user
}
test('annule puis confirme le rôle seul et recharge la liste des comptes', async () => {
  let row = other
  const bodies: unknown[] = []
  server.use(
    http.get(users, () => HttpResponse.json({ items: [row] })),
    http.patch(users + '/' + other.id + '/role', async ({ request }) => {
      bodies.push(await request.json())
      row = { ...other, role: 'AGENT' }
      return HttpResponse.json(row)
    }),
  )
  const client = visit()
  const user = await choose()
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(bodies).toEqual([])
  await choose()
  await user.click(screen.getByRole('button', { name: 'Confirmer le changement' }))
  expect(await screen.findByText('Rôle mis à jour.')).toBeVisible()
  expect(screen.getByText('Agent')).toBeVisible()
  expect(bodies).toEqual([{ role: 'AGENT' }])
  expect(client.getQueryState(keys.dashboard)?.isInvalidated).toBe(true)
})

test.each([200, 500])(
  'actualise son profil et quitte la liste après rétrogradation même si /auth/me répond %i',
  async (status) => {
    const id = admin.id.toUpperCase()
    let reads = 0
    server.use(
      http.get(users, () => HttpResponse.json({ items: [{ ...admin, id }] })),
      http.patch(users + '/' + id + '/role', () => HttpResponse.json({ ...admin, role: 'AGENT' })),
      http.get(me, () => {
        reads++
        return HttpResponse.json({ ...admin, role: 'AGENT', name: 'Profil relu' }, { status })
      }),
    )
    const client = visit()
    const user = await choose()
    expect(screen.getByText(/votre propre compte/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Confirmer le changement' }))
    expect(await screen.findByRole('heading', { name: 'Accès interdit' })).toBeVisible()
    await waitFor(() => expect(reads).toBe(1))
    await waitFor(() =>
      expect(client.getQueryData(keys.me)).toMatchObject({
        role: 'AGENT',
        name: status === 200 ? 'Profil relu' : admin.name,
      }),
    )
    expect(client.getQueriesData({ queryKey: keys.userLists })).toHaveLength(0)
  },
)

test.each([400, 403])('ne montre aucun succès après un refus %i', async (status) => {
  server.use(
    http.get(users, () => HttpResponse.json({ items: [other] })),
    http.patch(users + '/' + other.id + '/role', () => new HttpResponse(null, { status })),
    http.get(me, () => HttpResponse.json({ ...admin, role: 'AGENT' })),
  )
  visit()
  const user = await choose()
  await user.click(screen.getByRole('button', { name: 'Confirmer le changement' }))
  if (status === 403) await screen.findByRole('heading', { name: 'Accès interdit' })
  else {
    await screen.findByText(/Impossible de modifier le rôle/)
    expect(screen.getByText('Client')).toBeVisible()
  }
  expect(screen.queryByText('Rôle mis à jour.')).toBeNull()
})

test.each(['GET', 'PATCH'])(
  'purge les tickets administrateur après un refus de %s et recharge la liste client',
  async (method) => {
    let reads = 0
    const denied = () => new HttpResponse(null, { status: 403 })
    server.use(
      http.get(users, () => (method === 'GET' ? denied() : HttpResponse.json({ items: [other] }))),
      http.patch(users + '/' + other.id + '/role', denied),
      http.get(me, () => HttpResponse.json({ ...admin, role: 'CUSTOMER' })),
      http.get(env.apiBasePath + '/tickets', () => {
        reads++
        return HttpResponse.json({ items: [{ id: crypto.randomUUID(), title: 'Mon ticket' }] })
      }),
    )
    const client = visit()
    const ticket = { id: crypto.randomUUID(), title: 'Ticket confidentiel', createdBy: other.id }
    client.setQueryData(keys.tickets(), { items: [ticket] })
    client.setQueryData(keys.ticketView(ticket.id), ticket)
    client.setQueryData(keys.comments(ticket.id), { items: [] })
    const unrelated = queryKeys(other.id).tickets()
    client.setQueryData(unrelated, { items: [] })
    const user = userEvent.setup()
    if (method === 'PATCH') {
      await choose()
      await user.click(screen.getByRole('button', { name: 'Confirmer le changement' }))
    }
    const back = await screen.findByRole('link', { name: 'Retour à mon espace' })
    await waitFor(() => expect(back).toHaveAttribute('href', '/tickets'))
    expect(client.getQueryData(keys.tickets())).toBeUndefined()
    expect(client.getQueryData(keys.ticketView(ticket.id))).toBeUndefined()
    expect(client.getQueryData(keys.comments(ticket.id))).toBeUndefined()
    expect(client.getQueryData(keys.dashboard)).toBeUndefined()
    expect(client.getQueryData(unrelated)).toEqual({ items: [] })
    await user.click(back)
    expect(screen.queryByText(ticket.title)).toBeNull()
    expect(await screen.findByText('Mon ticket')).toBeVisible()
    expect(reads).toBe(1)
  },
)

test.each([
  [
    admin,
    'AGENT',
    'At least one administrator must remain.',
    'Administrateur',
    /dernier administrateur.*autre compte/,
  ],
  [
    { ...other, role: 'AGENT' },
    'CUSTOMER',
    "Reassign or unassign this agent's tickets first.",
    'Agent',
    /tickets.*Réaffectez-les ou retirez leur affectation/,
  ],
  [other, 'AGENT', 'Détail interne sensible', 'Client', /conflit.*Actualisez la liste/],
] as const)(
  'explique le conflit 409 pour %j et conserve le rôle',
  async (row, target, detail, label, message) => {
    let patches = 0
    server.use(
      http.get(users, () => HttpResponse.json({ items: [row] })),
      http.patch(users + '/' + row.id + '/role', () => {
        patches++
        return HttpResponse.json(
          { status: 409, detail },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        )
      }),
    )
    const client = visit()
    const user = await choose(target)
    await user.click(screen.getByRole('button', { name: 'Confirmer le changement' }))
    const alert = await screen.findByText(message)
    expect(alert).toHaveAttribute('role', 'alert')
    expect(alert).toHaveTextContent(/inchangé/)
    expect(alert).not.toHaveTextContent(detail)
    expect(screen.getByText(label)).toBeVisible()
    expect(screen.queryByText('Rôle mis à jour.')).toBeNull()
    expect(client.getQueryData(keys.me)).toEqual(admin)
    await user.click(screen.getByRole('button', { name: /Changer le rôle de/ }))
    expect(screen.getByRole('combobox')).toHaveValue(row.role)
    expect(patches).toBe(1)
  },
)
