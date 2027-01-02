import { mockAgents } from '@/test/agents'
import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { api, getSessionUserId, setAccessToken } from '@/api/client'
import { queryKeys } from '@/api/queryKeys'
import { AppRoutes } from '@/app/AppRoutes'
import { createQueryClient } from '@/app/queryClient'
import { env } from '@/config/env'
import { server } from '@/test/server'
import AccountMenu from './AccountMenu'
import { SessionProvider } from './SessionProvider'
import { loadSession } from './session'

beforeEach(mockAgents)

const profile = {
  id: crypto.randomUUID(),
  name: 'Alice',
  email: 'alice@example.org',
  role: 'CUSTOMER',
}
afterEach(() => {
  cleanup()
  setAccessToken(null)
  vi.useRealTimers()
})

async function connect(client: ReturnType<typeof createQueryClient>, seconds = 60) {
  const exp = Math.floor(Date.now() / 1000) + seconds
  const token = [
    crypto.randomUUID(),
    btoa(JSON.stringify({ sub: profile.id, exp })),
    crypto.randomUUID(),
  ].join('.')
  server.use(http.get(env.apiBasePath + '/auth/me', () => HttpResponse.json(profile)))
  await loadSession(client, token, new AbortController().signal)
  client.setQueryData(['private'], 'privé')
  client.getMutationCache().build(client, { mutationKey: ['private'] })
}

function mount(client: ReturnType<typeof createQueryClient>, path = '/profile') {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            <AccountMenu />
            <AppRoutes />
          </>
        ),
      },
    ],
    { initialEntries: [path] },
  )
  const redirects: string[] = []
  router.subscribe(({ location }) => {
    if (location.pathname === '/login') {
      expect(getSessionUserId()).toBeNull()
      expect(client.getQueryData(['private'])).toBeUndefined()
      expect(client.getMutationCache().getAll()).toHaveLength(0)
      redirects.push(location.key)
    }
  })
  render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>,
  )
  return redirects
}

test('déconnexion au clavier même depuis une page publique', async () => {
  const client = createQueryClient()
  await connect(client)
  const redirects = mount(client, '/403')
  const user = userEvent.setup()
  await user.tab()
  expect(screen.getByRole('button', { name: /Menu du compte/ })).toHaveFocus()
  await user.keyboard('{Enter}{ArrowDown}')
  expect(screen.getByRole('menuitem', { name: 'Se déconnecter' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeVisible()
  expect(redirects).toHaveLength(1)
  server.use(
    http.get(env.apiBasePath + '/tickets', ({ request }) =>
      HttpResponse.json({ authorized: request.headers.has('Authorization') }),
    ),
  )
  expect((await api.get('/tickets')).data.authorized).toBe(false)
})

test('une page privée rechargée sans jeton exige une connexion', async () => {
  const redirects = mount(createQueryClient())
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeVisible()
  expect(redirects).toHaveLength(1)
})

test('deux refus simultanés ne vident le cache et ne redirigent qu’une fois', async () => {
  const client = createQueryClient()
  await connect(client)
  const clear = vi.spyOn(client, 'clear')
  const redirects = mount(client)
  server.use(http.get(env.apiBasePath + '/tickets', () => new HttpResponse(null, { status: 401 })))
  await act(async () => {
    const results = await Promise.allSettled([api.get('/tickets'), api.get('/tickets')])
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected'])
  })
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeVisible()
  expect(clear).toHaveBeenCalledTimes(1)
  expect(redirects).toHaveLength(1)
})

test('expiration automatique à la date exp sans requête supplémentaire', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  const client = createQueryClient()
  await connect(client, 60)
  const redirects = mount(client)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(59000)
  })
  expect(getSessionUserId()).toBe(profile.id)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000)
  })
  expect(redirects).toHaveLength(1)
  expect(screen.getByRole('heading', { name: 'Connexion' })).toBeVisible()
})

test('refuse un jeton déjà expiré', async () => {
  await expect(connect(createQueryClient(), -1)).rejects.toThrow('Session expirée')
  expect(getSessionUserId()).toBeNull()
})

test('un PUT refusé actualise le profil sans déconnecter le compte', async () => {
  const client = createQueryClient()
  await connect(client)
  const keys = queryKeys(profile.id)
  client.setQueryData(keys.tickets(), { items: [] })
  const id = crypto.randomUUID()
  const path = '/tickets/' + id
  server.use(
    http.get(env.apiBasePath + path, () =>
      HttpResponse.json({
        id,
        title: 'Wifi',
        description: 'Panne',
        status: 'OPEN',
        createdBy: profile.id,
      }),
    ),
    http.put(env.apiBasePath + path, () => new HttpResponse(null, { status: 403 })),
    http.get(env.apiBasePath + '/auth/me', () =>
      HttpResponse.json({ ...profile, name: 'Alice Martin' }),
    ),
  )
  const redirects = mount(client, path + '/edit')
  await userEvent
    .setup()
    .click(await screen.findByRole('button', { name: 'Enregistrer les modifications' }))
  expect(await screen.findByRole('heading', { name: 'Accès interdit' })).toBeVisible()
  await waitFor(() => expect(client.getQueryData(keys.me)).toMatchObject({ name: 'Alice Martin' }))
  expect(client.getQueryData(keys.tickets())).toBeUndefined()
  expect(getSessionUserId()).toBe(profile.id)
  expect(redirects).toHaveLength(0)
})

test.each([403, 404])(
  'un commentaire refusé (%i) retire le ticket et le fil sans déconnecter le compte',
  async (status) => {
    const client = createQueryClient()
    await connect(client)
    const keys = queryKeys(profile.id)
    const id = crypto.randomUUID()
    const path = '/tickets/' + id
    const url = env.apiBasePath + path
    const ticket = { id, title: 'Dossier privé', createdBy: crypto.randomUUID(), status: 'OPEN' }
    client.setQueryData(keys.me, { ...profile, role: 'AGENT' })
    client.setQueryData(keys.tickets(), { items: [ticket] })
    client.setQueryData(keys.comments(id, { page: 1 }), { items: [] })
    let reads = 0
    let profiles = 0
    server.use(
      http.get(url, () =>
        ++reads === 1 ? HttpResponse.json(ticket) : new HttpResponse(null, { status: 404 }),
      ),
      http.get(url + '/comments', () =>
        HttpResponse.json({ items: [{ content: 'Message privé' }] }),
      ),
      http.post(url + '/comments', () => new HttpResponse(null, { status })),
      http.get(env.apiBasePath + '/auth/me', () => {
        profiles++
        return HttpResponse.json(profile)
      }),
    )
    mount(client, path)
    const user = userEvent.setup()
    expect(await screen.findByText('Message privé', {}, { timeout: 4000 })).toBeVisible()
    await user.type(screen.getByRole('textbox', { name: 'Votre commentaire' }), 'Réponse')
    await user.click(screen.getByRole('button', { name: 'Envoyer le commentaire' }))
    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeVisible()
    expect(screen.queryByText(/privé/)).toBeNull()
    expect(reads).toBeGreaterThan(1)
    expect(client.getQueriesData({ queryKey: keys.comments(id) })).toEqual([])
    expect(client.getQueryData(keys.tickets())).toBeUndefined()
    expect(client.getQueryData([...keys.ticketView(id), 'AGENT'])).toBeUndefined()
    await waitFor(() =>
      expect(client.getQueryData(keys.me)).toMatchObject({
        role: status === 403 ? 'CUSTOMER' : 'AGENT',
      }),
    )
    expect(profiles).toBe(status === 403 ? 1 : 0)
    expect(getSessionUserId()).toBe(profile.id)
  },
)
