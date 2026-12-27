import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { expect, test } from 'vitest'
import { env } from '@/config/env'
import { CurrentUser } from '@/features/auth/SessionProvider'
import type { Profile } from '@/features/auth/session'
import { server } from '@/test/server'
import { AppRoutes } from './AppRoutes'
import { createQueryClient } from './queryClient'

const account = { id: crypto.randomUUID(), name: 'Camille', email: 'camille@example.org' }
const ticket = crypto.randomUUID()
const detail = '/tickets/' + ticket

function Location() {
  const { pathname, search, hash } = useLocation()
  return <output>{pathname + search + hash}</output>
}

function visit(pathname: string, role?: Profile['role'], from?: unknown) {
  const client = createQueryClient()
  function tree(current?: Profile['role']) {
    return (
      <QueryClientProvider client={client}>
        <CurrentUser.Provider value={current ? { ...account, role: current } : null}>
          <MemoryRouter
            initialEntries={[from === undefined ? pathname : { pathname, state: { from } }]}
          >
            <AppRoutes />
            <Location />
          </MemoryRouter>
        </CurrentUser.Provider>
      </QueryClientProvider>
    )
  }
  const view = render(tree(role))
  return (next: Profile['role']) => view.rerender(tree(next))
}

test.each([
  '/tickets',
  '/tickets/new',
  '/profile',
  '/admin/users',
  '/dashboard',
  detail,
  detail + '/edit',
])('protège le lien direct %s avant authentification', async (path) => {
  visit(path)
  expect(await screen.findByText('/login')).toBeVisible()
  expect(screen.queryByText(/Bienvenue/)).not.toBeInTheDocument()
})

test('restaure les filtres, la page et l’ancre après connexion', async () => {
  const path = '/tickets?q=wifi&page=2#liste'
  const authenticate = visit(path)
  await screen.findByText('/login')
  authenticate('CUSTOMER')
  expect(await screen.findByText(path)).toBeVisible()
})

test.each([
  ['CUSTOMER', '/dashboard', '/403'],
  ['CUSTOMER', '/admin/users', '/403'],
  ['AGENT', '/admin/users', '/403'],
  ['ADMIN', '/admin/users', '/admin/users'],
  ['AGENT', '/login', '/dashboard'],
  ['ADMIN', '/register', '/dashboard'],
  ['CUSTOMER', '/login', '/tickets'],
  ['AGENT', '/profile', '/profile'],
] as const)('%s sur %s aboutit à %s', async (role, path, target) => {
  visit(path, role)
  expect(await screen.findByText(target)).toBeVisible()
  if (target === '/403') expect(screen.queryByText(/Bienvenue/)).not.toBeInTheDocument()
})

test.each([
  'https://example.org',
  '//example.org',
  '/\\example.org',
  '/tickets/../admin/users',
  '/tickets/%2F',
  '/login',
  '/admin/users',
  '/dashboard',
  42,
])('ignore la destination non autorisée %s', async (from) => {
  visit('/login', 'CUSTOMER', from)
  expect(await screen.findByText('/tickets')).toBeVisible()
})

test.each([
  ['CUSTOMER', true, 'OPEN', 'Modifier le ticket'],
  ['CUSTOMER', true, 'CLOSED', 'Accès interdit'],
  ['CUSTOMER', false, 'OPEN', 'Page introuvable'],
  ['AGENT', false, 'CLOSED', 'Modifier le ticket'],
] as const)('vérifie les droits de modification (%#)', async (role, owner, status, title) => {
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({
        id: ticket,
        createdBy: owner ? account.id : crypto.randomUUID(),
        status,
      }),
    ),
  )
  visit(detail + '/edit', role)
  expect(await screen.findByRole('heading', { name: title })).toBeVisible()
})

test('un ticket masqué affiche la même page qu’une adresse inconnue', async () => {
  server.use(http.get(env.apiBasePath + detail, () => new HttpResponse(null, { status: 404 })))
  visit(detail, 'CUSTOMER')
  expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeVisible()
})

test('une adresse inconnue ne révèle aucun contenu privé', () => {
  visit('/inconnue')
  expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeVisible()
})

test.each([
  ['', 'Détail du ticket'],
  ['/edit', 'Modifier le ticket'],
])('accepte un UUID en majuscules dans /tickets/:id%s', async (suffix, title) => {
  const id = 'abcde123-4567-4890-abcd-123456789abc'
  const path = '/tickets/' + id.toUpperCase()
  server.use(
    http.get(env.apiBasePath + path, () =>
      HttpResponse.json({ id, createdBy: account.id, status: 'OPEN' }),
    ),
  )
  visit(path + suffix, 'CUSTOMER')
  expect(await screen.findByRole('heading', { name: title })).toBeVisible()
})
