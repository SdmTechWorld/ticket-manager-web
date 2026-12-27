import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, expect, test } from 'vitest'
import { api, setAccessToken } from '@/api/client'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { LoginPage } from './LoginPage'

afterEach(() => setAccessToken(null))
const endpoint = env.apiBasePath + '/auth/login'
const password = '  exemple de saisie  '

async function fill() {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  )
  await user.type(screen.getByLabelText(/Adresse e-mail/), 'Alice@Example.org')
  await user.type(screen.getByLabelText(/^Mot de passe/), password)
  return user
}

test('valide les champs et place le focus sur la première erreur', async () => {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  )
  await user.click(screen.getByRole('button', { name: 'Se connecter' }))
  expect(await screen.findAllByRole('alert')).toHaveLength(2)
  expect(screen.getByLabelText(/Adresse e-mail/)).toHaveFocus()
})

test('envoie uniquement les identifiants au clavier et utilise le jeton en mémoire', async () => {
  const token = crypto.randomUUID()
  let body: unknown
  server.use(
    http.post(endpoint, async ({ request }) => {
      body = await request.json()
      return HttpResponse.json({ accessToken: token, tokenType: 'Bearer', expiresIn: 600 })
    }),
    http.get(env.apiBasePath + '/auth/me', ({ request }) =>
      HttpResponse.json({ authorized: request.headers.get('Authorization') === 'Bearer ' + token }),
    ),
  )
  const user = await fill()
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('status')).toHaveTextContent('Connexion réussie')
  expect(body).toEqual({ email: 'alice@example.org', password })
  expect((await api.get('/auth/me')).data.authorized).toBe(true)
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
