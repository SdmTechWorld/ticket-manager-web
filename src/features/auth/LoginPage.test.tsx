import { SessionProvider } from '@/features/auth/SessionProvider'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, expect, test } from 'vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/app/queryClient'
import { queryKeys } from '@/api/queryKeys'
import { api, getSessionUserId, setAccessToken } from '@/api/client'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { AppRoutes } from '@/app/AppRoutes'

afterEach(() => setAccessToken(null))
const endpoint = env.apiBasePath + '/auth/login'
const password = '  exemple de saisie  '

const profile = {
  id: crypto.randomUUID(),
  name: 'Alice',
  email: 'alice@example.org',
  role: 'CUSTOMER',
}
function issueToken() {
  return [
    crypto.randomUUID(),
    btoa(JSON.stringify({ sub: profile.id, role: 'ADMIN' })),
    crypto.randomUUID(),
  ].join('.')
}

async function fill(client = createQueryClient()) {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </QueryClientProvider>,
  )
  await user.type(screen.getByLabelText(/Adresse e-mail/), 'Alice@Example.org')
  await user.type(screen.getByLabelText(/^Mot de passe/), password)
  return user
}

test('valide les champs et place le focus sur la première erreur', async () => {
  const client = createQueryClient()
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <MemoryRouter initialEntries={['/login']}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </QueryClientProvider>,
  )
  await user.click(screen.getByRole('button', { name: 'Se connecter' }))
  expect(await screen.findAllByRole('alert')).toHaveLength(2)
  expect(screen.getByLabelText(/Adresse e-mail/)).toHaveFocus()
})

test('envoie uniquement les identifiants au clavier et utilise le jeton en mémoire', async () => {
  const token = issueToken()
  const client = createQueryClient()
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let body: unknown
  server.use(
    http.get(env.apiBasePath + '/tickets', () => HttpResponse.json({ items: [] })),
    http.post(endpoint, async ({ request }) => {
      body = await request.json()
      return HttpResponse.json({ accessToken: token, tokenType: 'Bearer', expiresIn: 600 })
    }),
    http.get(env.apiBasePath + '/auth/me', async ({ request }) => {
      await gate
      return request.headers.get('Authorization') === 'Bearer ' + token
        ? HttpResponse.json(profile)
        : new HttpResponse(null, { status: 401 })
    }),
  )
  const user = await fill(client)
  await user.keyboard('{Enter}')
  expect(await screen.findByText('Vérification du profil…')).toBeDisabled()
  expect(screen.queryByText('Tickets')).not.toBeInTheDocument()
  expect(getSessionUserId()).toBeNull()
  release()
  expect(await screen.findByRole('heading', { name: 'Tickets' })).toBeVisible()
  expect(await screen.findByText('Aucun ticket pour le moment.')).toBeInTheDocument()
  expect(getSessionUserId()).toBe(profile.id)
  expect(client.getQueryData(queryKeys(profile.id).me)).toEqual(profile)
  expect(body).toEqual({ email: 'alice@example.org', password })

  expect(JSON.stringify([localStorage, sessionStorage]).includes(token)).toBe(false)
})

test('masque les détails du 401 et permet de corriger la saisie', async () => {
  server.use(
    http.post(endpoint, () => HttpResponse.json({ detail: 'Compte inconnu' }, { status: 401 })),
  )
  const user = await fill()
  await user.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }))
  expect(screen.getByLabelText(/^Mot de passe/)).toHaveAttribute('type', 'text')
  await user.click(screen.getByRole('button', { name: 'Masquer le mot de passe' }))
  await user.click(screen.getByRole('button', { name: 'Se connecter' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Adresse e-mail ou mot de passe incorrect.',
  )
  expect(screen.queryByText(/Compte inconnu/)).not.toBeInTheDocument()
  expect(screen.getByLabelText(/^Mot de passe/)).toHaveValue(password)
})

test('préserve les saisies après une panne et refuse un succès sans jeton', async () => {
  server.use(
    http.post(endpoint, () => HttpResponse.error(), { once: true }),
    http.post(endpoint, () => HttpResponse.json({})),
  )
  const user = await fill()
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre')
  expect(screen.getByLabelText(/^Mot de passe/)).toHaveValue(password)
  await user.click(screen.getByRole('button', { name: 'Se connecter' }))
  expect(await screen.findByText(/Connexion impossible/)).toBeInTheDocument()
})

test.each([
  ['UUID différent', () => HttpResponse.json({ ...profile, id: crypto.randomUUID() })],
  ['rôle inconnu', () => HttpResponse.json({ ...profile, role: 'UNKNOWN' })],
  ['session refusée', () => new HttpResponse(null, { status: 401 })],
  ['panne réseau', () => HttpResponse.error()],
] as const)('ne publie aucun profil et retire le jeton après %s', async (_, response) => {
  const client = createQueryClient()
  server.use(
    http.post(endpoint, () => HttpResponse.json({ accessToken: issueToken() })),
    http.get(env.apiBasePath + '/auth/me', () => response()),
    http.get(env.apiBasePath + '/tickets', ({ request }) =>
      HttpResponse.json({ authenticated: request.headers.has('Authorization') }),
    ),
  )
  const user = await fill(client)
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(getSessionUserId()).toBeNull()
  expect(client.getQueryData(queryKeys(profile.id).me)).toBeUndefined()
  expect((await api.get('/tickets')).data.authenticated).toBe(false)
})

test('une réponse tardive ne remplace pas une nouvelle session', async () => {
  const token = crypto.randomUUID()
  server.use(
    http.post(endpoint, () => HttpResponse.json({ accessToken: issueToken() })),
    http.get(env.apiBasePath + '/auth/me', () => {
      setAccessToken(token)
      return HttpResponse.json(profile)
    }),
    http.get(env.apiBasePath + '/tickets', ({ request }) =>
      HttpResponse.json({ current: request.headers.get('Authorization') === 'Bearer ' + token }),
    ),
  )
  const user = await fill()
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Tickets' })).not.toBeInTheDocument()
  expect((await api.get('/tickets')).data.current).toBe(true)
})
