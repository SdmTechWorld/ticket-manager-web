import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { RegisterPage } from './RegisterPage'

const endpoint = env.apiBasePath + '/auth/register'
const password = ' ' + 'é'.repeat(35) + ' '

async function submit(value = password) {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  )
  await user.type(screen.getByLabelText(/^Nom/), ' Camille Martin ')
  await user.type(screen.getByLabelText(/Adresse e-mail/), 'Camille@Example.org')
  await user.type(screen.getByLabelText(/^Mot de passe/), value)
  await user.keyboard('{Enter}')
}

test('envoie seulement les trois champs et propose la connexion après 201', async () => {
  let body: unknown
  server.use(
    http.post(endpoint, async ({ request }) => {
      body = await request.json()
      return new HttpResponse(null, { status: 201 })
    }),
  )
  await submit()
  expect(await screen.findByRole('status')).toHaveTextContent('Compte créé')
  expect(body).toEqual({ name: 'Camille Martin', email: 'camille@example.org', password })
  expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/login')
  expect(screen.queryByLabelText(/^Mot de passe/)).not.toBeInTheDocument()
})

test('sur 409 conserve les champs publics et replace le focus sur l’adresse', async () => {
  server.use(http.post(endpoint, () => new HttpResponse(null, { status: 409 })))
  await submit()
  expect(await screen.findByRole('alert')).toHaveTextContent('déjà utilisée')
  expect(screen.getByLabelText(/^Nom/)).toHaveValue(' Camille Martin ')
  expect(screen.getByLabelText(/Adresse e-mail/)).toHaveValue('Camille@Example.org')
  expect(screen.getByLabelText(/Adresse e-mail/)).toHaveFocus()
  expect(screen.getByLabelText(/^Mot de passe/)).toHaveValue('')
})

test.each([
  ['court', '12 caractères'],
  [' '.repeat(12), '12 caractères'],
  [password + 'a', '72 octets'],
])('refuse un mot de passe invalide (%#)', async (value, message) => {
  await submit(value)
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
})

test('associe une erreur de validation serveur au nom', async () => {
  server.use(
    http.post(endpoint, () =>
      HttpResponse.json({ errors: [{ field: 'name', message: 'Nom incorrect' }] }, { status: 400 }),
    ),
  )
  await submit()
  await screen.findByText('Nom incorrect')
  expect(screen.getByLabelText(/^Nom/)).toHaveAccessibleDescription('Nom incorrect')
})

test('ne confirme pas la création sur une réponse 200', async () => {
  server.use(http.post(endpoint, () => HttpResponse.html('Page inattendue')))
  await submit()
  expect(await screen.findByRole('alert')).toHaveTextContent('Inscription non confirmée')
})
