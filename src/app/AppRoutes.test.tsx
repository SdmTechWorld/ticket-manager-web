import userEvent from '@testing-library/user-event'
import { focusManager, QueryClientProvider, QueryObserver } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { Link, MemoryRouter, useLocation } from 'react-router-dom'
import { beforeEach, expect, test } from 'vitest'
import { queryKeys } from '@/api/queryKeys'
import { env } from '@/config/env'
import { CurrentUser } from '@/features/auth/SessionProvider'
import type { Profile } from '@/features/auth/session'
import { agentId, secondId, mockAgents } from '@/test/agents'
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

function visit(
  pathname: string,
  role?: Profile['role'],
  from?: unknown,
  client = createQueryClient(),
) {
  function tree(current?: Profile['role'], id = account.id) {
    return (
      <QueryClientProvider client={client}>
        <CurrentUser.Provider value={current ? { ...account, id, role: current } : null}>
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
  return (next: Profile['role'], id = account.id) => view.rerender(tree(next, id))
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
  expect(screen.queryByRole('navigation', { name: 'Fil d’Ariane' })).not.toBeInTheDocument()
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

const filters = '?q=acc%C3%A8s+VPN%26wifi&status=OPEN&sort=title%2Casc&page=3&size=20#liste'

beforeEach(() => {
  mockAgents()
  server.use(http.get(env.apiBasePath + '/users', () => HttpResponse.json({ items: [] })))
  server.use(http.get(env.apiBasePath + '/dashboard/stats', () => HttpResponse.json({})))
  server.use(
    http.get(env.apiBasePath + '/tickets/:id/comments', () => HttpResponse.json({ items: [] })),
  )
  server.use(http.get(env.apiBasePath + '/tickets', () => HttpResponse.json({ items: [] })))
})

test('revient du détail à la liste en conservant exactement les paramètres et l’ancre', async () => {
  const user = userEvent.setup()
  server.use(
    http.get(env.apiBasePath + '/tickets', () =>
      HttpResponse.json({ items: [{ id: ticket, title: 'Ouvrir le ticket' }] }),
    ),
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({ id: ticket, createdBy: account.id }),
    ),
  )
  render(
    <QueryClientProvider client={createQueryClient()}>
      <CurrentUser.Provider value={{ ...account, role: 'CUSTOMER' }}>
        <MemoryRouter initialEntries={['/tickets' + filters]}>
          <AppRoutes />
          <Location />
        </MemoryRouter>
      </CurrentUser.Provider>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('link', { name: /Ouvrir le ticket/ }, { timeout: 5000 }))
  const back = await screen.findByRole('link', { name: 'Retour aux tickets' })
  expect(
    screen.getByRole('navigation', { name: 'Fil d’Ariane' }).querySelector('[aria-current="page"]'),
  ).toHaveTextContent('Détail du ticket')
  expect(screen.getByRole('link', { name: 'Tickets' })).toHaveAttribute(
    'href',
    '/tickets' + filters,
  )
  back.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByText('/tickets' + filters)).toBeVisible()
})

test('le fil de modification relie la liste et le détail avec les mêmes filtres', async () => {
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({ id: ticket, createdBy: account.id, status: 'OPEN' }),
    ),
  )
  visit(detail + '/edit' + filters, 'CUSTOMER')
  expect(await screen.findByRole('link', { name: 'Retour au ticket' })).toHaveAttribute(
    'href',
    detail + filters,
  )
  expect(screen.getByRole('link', { name: 'Détail du ticket' })).toHaveAttribute(
    'href',
    detail + filters,
  )
  await userEvent.setup().click(screen.getByRole('link', { name: 'Tickets' }))
  expect(screen.getByText('/tickets' + filters)).toBeVisible()
})

test('un détail ouvert directement revient à la liste sans historique', async () => {
  server.use(http.get(env.apiBasePath + detail, () => HttpResponse.json({ id: ticket })))
  visit(detail, 'AGENT')
  expect(await screen.findByRole('link', { name: 'Retour aux tickets' })).toHaveAttribute(
    'href',
    '/tickets',
  )
})

test('la création conserve la page de la liste', () => {
  visit('/tickets/new?page=2', 'CUSTOMER')
  expect(screen.getByRole('link', { name: 'Retour aux tickets' })).toHaveAttribute(
    'href',
    '/tickets?page=2',
  )
})

test.each([
  ['CUSTOMER', 'Client'],
  ['AGENT', 'Agent'],
  ['ADMIN', 'Administrateur'],
] as const)('affiche le profil %s en lecture seule', (role, label) => {
  visit('/profile', role)
  expect(screen.getByRole('heading', { name: 'Mon profil' })).toBeVisible()
  for (const value of [account.name, account.email, account.id, label, 'Date indisponible']) {
    expect(screen.getByText(value)).toBeVisible()
  }
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test.each([403, 404])(
  'masque le contenu et le motif du refus HTTP %i sur un ticket',
  async (status) => {
    let requests = 0
    server.use(
      http.get(env.apiBasePath + detail + '/comments', () => {
        requests++
        return HttpResponse.json({ items: [] })
      }),
      http.get(env.apiBasePath + detail, () =>
        HttpResponse.json({ detail: 'Détail confidentiel', id: ticket }, { status }),
      ),
    )
    visit(detail, 'CUSTOMER')
    expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeVisible()
    expect(screen.getByText('Erreur 404')).toBeVisible()
    expect(requests).toBe(0)
    expect(screen.queryByText(/confidentiel/)).not.toBeInTheDocument()
    expect(screen.queryByText(ticket)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à mon espace' })).toHaveAttribute(
      'href',
      '/tickets',
    )
  },
)

test('un agent refusé peut revenir au tableau de bord au clavier', async () => {
  visit('/admin/users', 'AGENT')
  expect(await screen.findByRole('heading', { name: 'Accès interdit' })).toBeVisible()
  expect(screen.getByText('Erreur 403')).toBeVisible()
  screen.getByRole('link', { name: 'Retour à mon espace' }).focus()
  await userEvent.setup().keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()
})

test('une adresse inconnue propose un retour public sans profil', () => {
  visit('/inconnue')
  expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/')
  expect(screen.queryByText(account.email)).not.toBeInTheDocument()
})

test.each([
  ['CUSTOMER', 'MEDIUM'],
  ['AGENT', 'HIGH'],
  ['ADMIN', 'CRITICAL'],
] as const)('crée un ticket pour %s puis ouvre son détail', async (role, priority) => {
  const user = userEvent.setup()
  let body: unknown
  const created = { id: ticket, status: 'OPEN', createdBy: account.id }
  server.use(
    http.post(env.apiBasePath + '/tickets', async ({ request }) => {
      body = await request.json()
      return HttpResponse.json(created, { status: 201 })
    }),
    http.get(env.apiBasePath + detail, () => HttpResponse.json(created)),
  )
  visit('/tickets/new?page=2#liste', role)
  await user.type(screen.getByRole('textbox', { name: 'Titre' }), ' Wifi ')
  await user.type(screen.getByRole('textbox', { name: 'Description' }), ' En panne ')
  if (priority !== 'MEDIUM') await user.selectOptions(screen.getByRole('combobox'), priority)
  screen.getByRole('button', { name: 'Créer le ticket' }).focus()
  await user.keyboard('{Enter}')
  expect(await screen.findByText(detail + '?page=2#liste')).toBeVisible()
  expect(body).toStrictEqual({
    title: 'Wifi',
    description: 'En panne',
    ...(priority === 'MEDIUM' ? {} : { priority }),
  })
})

test('valide les longueurs en points de code et conserve la saisie après un refus', async () => {
  const user = userEvent.setup()
  server.use(
    http.post(env.apiBasePath + '/tickets', () =>
      HttpResponse.json({ errors: [{ field: 'title', message: 'Titre refusé' }] }, { status: 400 }),
    ),
  )
  visit('/tickets/new', 'CUSTOMER')
  const title = screen.getByRole('textbox', { name: 'Titre' })
  const submit = screen.getByRole('button', { name: 'Créer le ticket' })
  await user.click(title)
  await user.paste('😀'.repeat(151))
  await user.click(submit)
  expect(await screen.findByText(/Limitez la saisie à 150/)).toBeVisible()
  expect(screen.getByText('Ce champ est obligatoire.')).toBeVisible()
  await user.clear(title)
  await user.paste('😀'.repeat(150))
  const description = screen.getByRole('textbox', { name: 'Description' })
  await user.click(description)
  await user.paste('a'.repeat(5001))
  await user.click(submit)
  expect(await screen.findByText(/Limitez la saisie à 5000/)).toBeVisible()
  await user.clear(description)
  await user.type(description, 'Panne')
  await user.click(submit)
  expect(await screen.findByText('Titre refusé')).toBeVisible()
  expect(description).toHaveValue('Panne')
  expect(submit).toBeEnabled()
})

test.each([
  [200, 'OPEN', ticket],
  [201, 'CLOSED', ticket],
  [201, 'OPEN', '../profile'],
] as const)('refuse une confirmation incohérente %i %s %s', async (status, state, id) => {
  server.use(
    http.post(env.apiBasePath + '/tickets', () =>
      HttpResponse.json({ id, status: state }, { status }),
    ),
  )
  visit('/tickets/new', 'CUSTOMER')
  const user = userEvent.setup()
  await user.type(screen.getByRole('textbox', { name: 'Titre' }), 'Wifi')
  await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Panne')
  await user.click(screen.getByRole('button', { name: 'Créer le ticket' }))
  expect(await screen.findByText(/Création non confirmée/)).toBeVisible()
  expect(screen.getByText('/tickets/new')).toBeVisible()
})

test('affiche le ticket en texte brut puis masque les données en cache après une 404', async () => {
  const client = createQueryClient()
  let calls = 0
  const description = '<b>Confidentiel</b>\nDeuxième ligne'
  server.use(
    http.get(env.apiBasePath + detail, () => {
      calls++
      return HttpResponse.json({
        id: ticket,
        title: 'Accès VPN',
        description,
        createdBy: account.id.toUpperCase(),
        assignedTo: null,
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        createdAt: '2026-04-01T14:00:00Z',
        updatedAt: '2026-04-02T12:00:00Z',
      })
    }),
  )
  visit(detail, 'CUSTOMER', undefined, client)
  expect(await screen.findByRole('heading', { name: 'Accès VPN' })).toBeVisible()
  expect(calls).toBe(1)
  const content = screen.getByText(/Confidentiel/)
  expect(content.textContent).toBe(description)
  expect(content.childElementCount).toBe(0)
  for (const text of ['#' + ticket, 'Vous', 'Non affecté', 'En cours', 'Haute'])
    expect(screen.getByText(text)).toBeVisible()
  expect(screen.getByText(/1 avril 2026/)).toHaveAttribute('datetime', '2026-04-01T14:00:00Z')
  expect(screen.getByText(/2 avril 2026/)).toHaveTextContent('12:00 UTC')
  server.use(http.get(env.apiBasePath + detail, () => new HttpResponse(null, { status: 404 })))
  await act(async () => {
    await client.invalidateQueries()
  })
  expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeVisible()
  expect(screen.queryByText(/Confidentiel|Accès VPN/)).toBeNull()
})

test('affiche les noms du créateur et de l’agent comme texte pour le personnel', async () => {
  const owner = crypto.randomUUID()
  const agent = crypto.randomUUID()
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({
        id: ticket,
        createdBy: owner,
        createdByName: '<b>Élise</b>',
        assignedTo: agent,
        assignedToName: 'Lina Martin',
      }),
    ),
  )
  visit(detail, 'AGENT')
  expect(await screen.findByText('<b>Élise</b>')).toBeVisible()
  expect(screen.queryByText(owner)).toBeNull()
  expect(screen.queryByText(agent)).toBeNull()
  expect(screen.getByText('Lina Martin')).toBeVisible()
  expect(screen.getByText('Description indisponible')).toBeVisible()
})

test('ne révèle pas les UUID si les noms manquent et distingue un agent inconnu d’un ticket non affecté', async () => {
  const owner = crypto.randomUUID()
  const agent = crypto.randomUUID()
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({
        id: ticket,
        createdBy: owner,
        createdByName: '  ',
        assignedTo: agent,
        assignedToName: null,
      }),
    ),
  )
  visit(detail, 'AGENT')
  expect(await screen.findAllByText('Non renseigné')).toHaveLength(2)
  expect(screen.queryByText('Non affecté')).toBeNull()
  expect(screen.queryByText(owner)).toBeNull()
  expect(screen.queryByText(agent)).toBeNull()
})

test('masque un ticket appartenant à un autre client même après une réponse 200', async () => {
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({ id: ticket, title: 'Privé', createdBy: crypto.randomUUID() }),
    ),
  )
  visit(detail, 'CUSTOMER')
  expect(await screen.findByRole('heading', { name: 'Page introuvable' })).toBeVisible()
  expect(screen.queryByText('Privé')).toBeNull()
})

test.each([
  ['CUSTOMER', 'OPEN'],
  ['AGENT', 'CLOSED'],
  ['ADMIN', 'RESOLVED'],
] as const)(
  'modification par %s en %s avec uniquement le titre et la description',
  async (role, status) => {
    const user = userEvent.setup()
    const data = {
      id: ticket,
      createdBy: role === 'CUSTOMER' ? account.id : crypto.randomUUID(),
      title: 'Wifi',
      description: 'Panne',
      priority: 'HIGH',
      status,
    }
    let body: unknown
    server.use(
      http.get(env.apiBasePath + detail, () => HttpResponse.json(data)),
      http.put(env.apiBasePath + detail, async ({ request }) => {
        body = await request.json()
        Object.assign(data, body)
        return HttpResponse.json(data)
      }),
    )
    visit(detail + filters, role)
    await user.click(await screen.findByRole('link', { name: 'Modifier le ticket' }))
    const title = await screen.findByDisplayValue('Wifi')
    expect(screen.getByDisplayValue('Panne')).toBeVisible()
    expect(screen.queryByRole('combobox')).toBeNull()
    await user.type(title, ' 5G ')
    await user.tab()
    await user.keyboard('{End} réseau ')
    await user.tab()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Wifi 5G' })).toBeVisible()
    expect(screen.getByText(detail + filters)).toBeVisible()
    expect(body).toStrictEqual({ title: 'Wifi 5G', description: 'Panne réseau' })
  },
)

test('un client ne voit pas la modification après la prise en charge', async () => {
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({
        id: ticket,
        title: 'Wifi',
        createdBy: account.id,
        status: 'IN_PROGRESS',
      }),
    ),
  )
  visit(detail, 'CUSTOMER')
  expect(await screen.findByRole('heading', { name: 'Wifi' })).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Modifier le ticket' })).toBeNull()
})

test.each([
  [403, 'Accès interdit'],
  [404, 'Page introuvable'],
] as const)(
  'masque la saisie si les droits changent pendant la modification (%i)',
  async (status, heading) => {
    const user = userEvent.setup()
    const data = {
      id: ticket,
      createdBy: account.id,
      title: 'Wifi',
      description: 'Panne',
      status: 'OPEN',
    }
    server.use(
      http.get(env.apiBasePath + detail, () => HttpResponse.json(data)),
      http.put(env.apiBasePath + detail, () => HttpResponse.json({ detail: 'privé' }, { status })),
    )
    visit(detail + '/edit', 'CUSTOMER')
    await user.type(await screen.findByDisplayValue('Wifi'), ' privé')
    data.status = 'IN_PROGRESS'
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))
    expect(await screen.findByRole('heading', { name: heading })).toBeVisible()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByText(/privé/)).toBeNull()
  },
)

test('conserve les corrections après une erreur de validation du PUT', async () => {
  const user = userEvent.setup()
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({ id: ticket, title: 'Wifi', description: 'Panne' }),
    ),
    http.put(env.apiBasePath + detail, () =>
      HttpResponse.json(
        { errors: [{ field: 'description', message: 'Précisez la panne' }] },
        { status: 400 },
      ),
    ),
  )
  visit(detail + '/edit', 'AGENT')
  const description = await screen.findByDisplayValue('Panne')
  await user.type(description, ' réseau')
  await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))
  expect(await screen.findByText('Précisez la panne')).toBeVisible()
  expect(description).toHaveValue('Panne réseau')
  expect(description).not.toHaveAttribute('readonly')
})

test('actualise le détail ouvert avant la fin du PUT', async () => {
  const user = userEvent.setup()
  const data = {
    id: ticket,
    title: 'Wifi',
    description: 'Panne',
    status: 'OPEN',
    createdBy: account.id,
  }
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  server.use(
    http.get(env.apiBasePath + detail, () => HttpResponse.json(data)),
    http.put(env.apiBasePath + detail, async ({ request }) => {
      const changes = await request.json()
      await pending
      Object.assign(data, changes)
      return HttpResponse.json(data)
    }),
  )
  visit(detail + '/edit' + filters, 'CUSTOMER')
  await user.type(await screen.findByDisplayValue('Wifi'), ' invité')
  await user.type(screen.getByDisplayValue('Panne'), ' réseau')
  await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }))
  try {
    await user.click(screen.getByRole('link', { name: 'Retour au ticket' }))
    expect(await screen.findByRole('heading', { name: 'Wifi' })).toBeVisible()
  } finally {
    release()
  }
  expect(await screen.findByRole('heading', { name: 'Wifi invité' })).toBeVisible()
  expect(screen.getByText('Panne réseau')).toBeVisible()
  expect(screen.getByText(detail + filters)).toBeVisible()
})

function mockTicket() {
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({ id: ticket, title: 'Panne VPN', createdBy: account.id, status: 'OPEN' }),
    ),
  )
}

test.each(['AGENT', 'CUSTOMER'] as const)('masque la suppression pour %s', async (role) => {
  mockTicket()
  visit(detail, role)
  expect(await screen.findByRole('heading', { name: 'Panne VPN' })).toBeVisible()
  expect(screen.queryByRole('button', { name: /Supprimer/ })).toBeNull()
})

test('annule sans DELETE puis confirme une seule fois et purge le ticket et ses commentaires après 204', async () => {
  const client = createQueryClient()
  const keys = queryKeys(account.id)
  const other = keys.comments(crypto.randomUUID())
  client.setQueryData(other, 'autre')
  client.setQueryData(keys.comments(ticket), 'privé')
  client.setQueryData(keys.comments(ticket, { page: 2 }), 'suite')
  client.setQueryData(keys.dashboard, {})
  const user = userEvent.setup()
  let calls = 0
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  mockTicket()
  server.use(
    http.delete(env.apiBasePath + detail, async () => {
      calls++
      await pending
      return new HttpResponse(null, { status: 204 })
    }),
  )
  visit(detail + filters, 'ADMIN', undefined, client)
  const trigger = await screen.findByRole(
    'button',
    { name: 'Supprimer le ticket' },
    { timeout: 5000 },
  )
  await user.click(trigger)
  expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/tous ses commentaires/)
  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(calls).toBe(0)
  await user.click(trigger)
  try {
    await user.dblClick(screen.getByRole('button', { name: 'Supprimer définitivement' }))
    expect(screen.getByRole('button', { name: /Suppression en cours/ })).toBeDisabled()
    expect(client.getQueryData(keys.comments(ticket))).toBe('privé')
  } finally {
    release()
  }
  expect(await screen.findByText('/tickets' + filters)).toBeVisible()
  expect(calls).toBe(1)
  expect(client.getQueriesData({ queryKey: keys.ticket(ticket) })).toHaveLength(0)
  expect(client.getQueryData(other)).toBe('autre')
  expect(client.getQueryData(keys.dashboard)).toBeUndefined()
})

test.each([200, 500])('ne confirme pas une suppression après HTTP %i', async (status) => {
  const user = userEvent.setup()
  mockTicket()
  const client = createQueryClient()
  const comments = queryKeys(account.id).comments(ticket)
  client.setQueryData(comments, 'discussion')
  server.use(http.delete(env.apiBasePath + detail, () => new HttpResponse(null, { status })))
  visit(detail, 'ADMIN', undefined, client)
  await user.click(await screen.findByRole('button', { name: 'Supprimer le ticket' }))
  await user.click(screen.getByRole('button', { name: 'Supprimer définitivement' }))
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Annuler' })).toBeEnabled()
  expect(client.getQueryData(comments)).toBe('discussion')
})

test.each([
  [403, 'Accès interdit'],
  [404, 'Page introuvable'],
] as const)('masque le ticket après refus de suppression %i', async (status, title) => {
  const user = userEvent.setup()
  mockTicket()
  server.use(http.delete(env.apiBasePath + detail, () => new HttpResponse(null, { status })))
  visit(detail, 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Supprimer le ticket' }))
  await user.click(screen.getByRole('button', { name: 'Supprimer définitivement' }))
  expect(await screen.findByRole('heading', { name: title })).toBeVisible()
  expect(screen.queryByText('Panne VPN')).toBeNull()
})

test('revient à la liste si le contrôle au retour sur l’onglet termine avant le DELETE', async () => {
  const user = userEvent.setup()
  let finishDelete!: () => void
  let finishGet!: () => void
  const deleting = new Promise<void>((resolve) => {
    finishDelete = resolve
  })
  const checking = new Promise<void>((resolve) => {
    finishGet = resolve
  })
  let reads = 0
  server.use(
    http.get(env.apiBasePath + detail, async () => {
      const count = ++reads
      if (count > 1) await checking
      return HttpResponse.json({ id: ticket, title: 'VPN ' + count })
    }),
    http.delete(env.apiBasePath + detail, async () => {
      await deleting
      return new HttpResponse(null, { status: 204 })
    }),
  )
  visit(detail + filters, 'ADMIN')
  await user.click(
    await screen.findByRole('button', { name: 'Supprimer le ticket' }, { timeout: 5000 }),
  )
  await user.click(screen.getByRole('button', { name: 'Supprimer définitivement' }))
  try {
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    expect(await screen.findByText('Vérification de l’accès…')).toBeVisible()
    finishGet()
    expect(await screen.findByText('VPN 2', { selector: 'h1' })).toBeInTheDocument()
  } finally {
    focusManager.setFocused(undefined)
    finishGet()
    finishDelete()
  }
  expect(await screen.findByText('/tickets' + filters)).toBeVisible()
})

const assignUrl = env.apiBasePath + detail + '/assign'
const unassigned = {
  id: ticket,
  title: 'VPN',
  assignedTo: null,
  createdBy: account.id,
  status: 'OPEN',
}
function visitAssignment(role: Profile['role'], client = createQueryClient()) {
  server.use(http.get(env.apiBasePath + detail, () => HttpResponse.json(unassigned)))
  visit(detail, role, undefined, client)
}

test('le client voit l’affectation sans pouvoir la modifier', async () => {
  visitAssignment('CUSTOMER')
  expect(await screen.findByText('Non affecté')).toBeVisible()
  expect(screen.queryByRole('form', { name: 'Gérer l’affectation' })).toBeNull()
})

test('un agent peut prendre le ticket puis retirer son affectation avec null', async () => {
  const client = createQueryClient()
  const keys = queryKeys(account.id)
  client.setQueryData(keys.tickets({ status: 'OPEN' }), { items: [] })
  client.setQueryData(keys.dashboard, {})
  const user = userEvent.setup()
  const bodies: unknown[] = []
  server.use(
    http.patch(assignUrl, async ({ request }) => {
      const body = await request.json()
      bodies.push(body)
      return HttpResponse.json({
        ...unassigned,
        assignedTo: bodies.length === 1 ? account.id : null,
      })
    }),
  )
  visitAssignment('AGENT', client)
  await user.click(await screen.findByRole('button', { name: 'M’affecter' }))
  await screen.findByRole('button', { name: 'Retirer l’agent' })
  expect(screen.getByText('Affectation').nextElementSibling).toHaveTextContent('Vous')
  expect(client.getQueryState(keys.dashboard)?.isInvalidated).toBe(true)
  expect(client.getQueryState(keys.tickets({ status: 'OPEN' }))?.isInvalidated).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Retirer l’agent' }))
  expect(await screen.findByText('Non affecté')).toBeVisible()
  expect(bodies).toStrictEqual([{ assignedTo: account.id }, { assignedTo: null }])
})

test.each(['ADMIN', 'AGENT'] as const)(
  'sélectionne par nom puis affecte au clavier pour %s',
  async (role) => {
    const agent = agentId
    const user = userEvent.setup()
    const bodies: unknown[] = []
    server.use(
      http.patch(assignUrl, async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json({
          ...unassigned,
          assignedTo: agent,
          assignedToName: 'Lina Martin',
        })
      }),
    )
    visitAssignment(role)
    const input = await screen.findByRole('combobox', { name: 'Agent à affecter' })
    if (role === 'ADMIN') expect(screen.queryByRole('button', { name: 'M’affecter' })).toBeNull()
    const submit = screen.getByRole('button', { name: 'Affecter' })
    expect(submit).toBeDisabled()
    await screen.findByRole('option', { name: 'Alex' })
    await user.selectOptions(input, 'Alex')
    submit.focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Lina Martin')).toBeVisible()
    expect(screen.getByRole('combobox', { name: 'Agent à affecter' })).toHaveValue('')
    expect(bodies).toStrictEqual([{ assignedTo: agent }])
  },
)

test.each([400, 409])(
  'conserve l’affectation si le serveur refuse un non-agent (%i)',
  async (status) => {
    const user = userEvent.setup()
    const target = agentId
    server.use(
      http.patch(assignUrl, () =>
        HttpResponse.json(
          { errors: [{ field: 'assignedTo', message: 'Ce compte n’est pas un agent.' }] },
          { status },
        ),
      ),
    )
    visitAssignment('AGENT')
    await screen.findByRole('option', { name: 'Alex' })
    await user.selectOptions(screen.getByLabelText('Agent à affecter'), target)
    await user.click(screen.getByRole('button', { name: 'Affecter' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/agent/)
    expect(screen.getByText('Non affecté')).toBeVisible()
    expect(screen.getByDisplayValue('Alex')).toBeEnabled()
  },
)

test.each(['avant envoi', 'après correction'] as const)(
  'préserve le brouillon d’affectation %s pendant la vérification des droits',
  async (scenario) => {
    const user = userEvent.setup()
    visitAssignment('AGENT')
    const input = await screen.findByRole('combobox', { name: 'Agent à affecter' })
    await screen.findByRole('option', { name: 'Sam' })
    if (scenario === 'après correction') {
      server.use(http.patch(assignUrl, () => new HttpResponse(null, { status: 400 })))
      await user.selectOptions(input, agentId)
      await user.click(screen.getByRole('button', { name: 'Affecter' }))
      await screen.findByRole('alert')
    }
    const draft = secondId
    await user.selectOptions(input, draft)
    expect(input).toHaveValue(draft)
    let finish!: () => void
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    server.use(
      http.get(env.apiBasePath + detail, async () => {
        await pending
        return HttpResponse.json(unassigned)
      }),
    )
    try {
      await act(async () => {
        focusManager.setFocused(false)
        focusManager.setFocused(true)
      })
      expect(await screen.findByText('Vérification de l’accès…')).toBeVisible()
      expect(screen.queryByRole('textbox')).toBeNull()
      expect(screen.queryByRole('heading', { name: 'VPN' })).toBeNull()
    } finally {
      focusManager.setFocused(undefined)
      finish()
    }
    expect(await screen.findByRole('combobox', { name: 'Agent à affecter' })).toHaveValue(draft)
  },
)

const statusUrl = env.apiBasePath + detail + '/status'
test.each([
  ['AGENT', 'OPEN', 'Passer en cours', 'IN_PROGRESS', 'En cours'],
  ['ADMIN', 'IN_PROGRESS', 'Marquer comme résolu', 'RESOLVED', 'Résolu'],
  ['AGENT', 'RESOLVED', 'Clôturer le ticket', 'CLOSED', 'Clôturé'],
  ['ADMIN', 'RESOLVED', 'Rouvrir le ticket', 'OPEN', 'Ouvert'],
  ['AGENT', 'CLOSED', 'Rouvrir le ticket', 'OPEN', 'Ouvert'],
] as const)('%s change le statut de %s avec « %s »', async (role, from, action, to, label) => {
  const user = userEvent.setup()
  const client = createQueryClient()
  const keys = queryKeys(account.id)
  client.setQueryData(keys.tickets({ status: 'OPEN' }), { items: [] })
  client.setQueryData(keys.dashboard, {})
  const bodies: unknown[] = []
  const agent = crypto.randomUUID()
  const data = { ...unassigned, status: from, assignedTo: agent, assignedToName: 'Lina Martin' }
  server.use(
    http.get(env.apiBasePath + detail, () => HttpResponse.json(data)),
    http.patch(statusUrl, async ({ request }) => {
      bodies.push(await request.json())
      return HttpResponse.json({ ...data, status: to })
    }),
  )
  visit(detail, role, undefined, client)
  const group = await screen.findByRole('group', { name: 'Changer le statut' })
  expect(group.querySelectorAll('button')).toHaveLength(from === 'RESOLVED' ? 2 : 1)
  const button = screen.getByRole('button', { name: action })
  button.focus()
  await user.keyboard('{Enter}')
  expect(await screen.findByText(label)).toBeVisible()
  expect(bodies).toStrictEqual([{ status: to }])
  expect(screen.getByText('Lina Martin')).toBeVisible()
  expect(client.getQueryState(keys.dashboard)?.isInvalidated).toBe(true)
  expect(client.getQueryState(keys.tickets({ status: 'OPEN' }))?.isInvalidated).toBe(true)
})

test.each([
  ['CUSTOMER', 'OPEN'],
  ['AGENT', 'UNKNOWN'],
] as const)('aucune transition pour %s en %s', async (role, status) => {
  server.use(http.get(env.apiBasePath + detail, () => HttpResponse.json({ ...unassigned, status })))
  visit(detail, role)
  expect(await screen.findByRole('heading', { name: 'VPN' })).toBeVisible()
  expect(screen.queryByRole('group', { name: 'Changer le statut' })).toBeNull()
})

test('recharge le statut après un conflit sans perdre le brouillon d’affectation', async () => {
  const user = userEvent.setup()
  let status = 'OPEN'
  server.use(
    http.get(env.apiBasePath + detail, () => HttpResponse.json({ ...unassigned, status })),
    http.patch(statusUrl, () => {
      status = 'RESOLVED'
      return new HttpResponse(null, { status: 409 })
    }),
  )
  visit(detail, 'AGENT')
  await screen.findByRole('option', { name: 'Sam' })
  await user.selectOptions(screen.getByLabelText('Agent à affecter'), secondId)
  await user.click(screen.getByRole('button', { name: 'Passer en cours' }))
  expect(await screen.findByText('Résolu')).toBeVisible()
  expect(await screen.findByRole('alert')).toHaveTextContent(/conflit/)
  expect(screen.getByDisplayValue('Sam')).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Rouvrir le ticket' })).toBeEnabled()
})

test('refuse une réponse incohérente et bloque les changements simultanés', async () => {
  const user = userEvent.setup()
  let finish!: () => void
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  server.use(
    http.patch(statusUrl, async () => {
      await pending
      return HttpResponse.json({ ...unassigned, status: 'CLOSED' })
    }),
  )
  visitAssignment('AGENT')
  try {
    await user.click(await screen.findByRole('button', { name: 'Passer en cours' }))
    expect(screen.getByRole('button', { name: 'Passer en cours' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'M’affecter' })).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Nouvelle priorité' })).toBeDisabled()
  } finally {
    finish()
  }
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByText('Ouvert')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Passer en cours' })).toBeEnabled()
})

const priorityUrl = env.apiBasePath + detail + '/priority'
test.each([
  ['AGENT', 'LOW', 'Basse', 'OPEN', 'Ouvert'],
  ['ADMIN', 'MEDIUM', 'Moyenne', 'IN_PROGRESS', 'En cours'],
  ['AGENT', 'HIGH', 'Haute', 'RESOLVED', 'Résolu'],
  ['ADMIN', 'CRITICAL', 'Critique', 'CLOSED', 'Clôturé'],
] as const)(
  '%s applique la priorité %s sans changer le statut',
  async (role, priority, label, status, statusLabel) => {
    const user = userEvent.setup()
    const client = createQueryClient()
    const keys = queryKeys(account.id)
    const list = keys.tickets({ priority: 'LOW' })
    client.setQueryData(list, { items: [] })
    client.setQueryData(keys.dashboard, {})
    const data = { ...unassigned, status, priority: priority === 'LOW' ? 'HIGH' : 'LOW' }
    const bodies: unknown[] = []
    server.use(
      http.get(env.apiBasePath + detail, () => HttpResponse.json(data)),
      http.patch(priorityUrl, async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json({ ...data, priority })
      }),
    )
    visit(detail, role, undefined, client)
    const select = await screen.findByRole('combobox', { name: 'Nouvelle priorité' })
    const save = screen.getByRole('button', { name: 'Modifier la priorité' })
    expect(select).toHaveValue(data.priority)
    expect(save).toBeDisabled()
    await user.selectOptions(select, priority)
    expect(bodies).toHaveLength(0)
    save.focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Priorité mise à jour.')).toBeVisible()
    expect(bodies).toStrictEqual([{ priority }])
    expect(screen.getByText('Priorité').nextElementSibling).toHaveTextContent(label)
    expect(screen.getByText('Statut').nextElementSibling).toHaveTextContent(statusLabel)
    expect(save).toBeDisabled()
    expect(client.getQueryState(list)?.isInvalidated).toBe(true)
    expect(client.getQueryState(keys.dashboard)?.isInvalidated).toBe(true)
  },
)

test('le client consulte la priorité sans pouvoir la modifier', async () => {
  server.use(
    http.get(env.apiBasePath + detail, () =>
      HttpResponse.json({ ...unassigned, priority: 'HIGH' }),
    ),
  )
  visit(detail, 'CUSTOMER')
  expect(await screen.findByText('Haute')).toBeVisible()
  expect(screen.queryByRole('form', { name: 'Modifier la priorité' })).toBeNull()
})

test.each([200, 400, 409])(
  'préserve la priorité et le choix après une modification non confirmée (%i)',
  async (status) => {
    const user = userEvent.setup()
    const data = { ...unassigned, priority: 'LOW' }
    server.use(
      http.get(env.apiBasePath + detail, () => HttpResponse.json(data)),
      http.patch(priorityUrl, () =>
        HttpResponse.json(
          status === 200 ? data : { errors: [{ field: 'priority', message: 'Priorité refusée' }] },
          { status },
        ),
      ),
    )
    visit(detail, 'AGENT')
    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Nouvelle priorité' }),
      'CRITICAL',
    )
    await user.click(screen.getByRole('button', { name: 'Modifier la priorité' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toBeVisible()
    if (status === 400) expect(alert).toHaveTextContent('Priorité refusée')
    if (status === 409) expect(alert).toHaveTextContent('Conflit')
    expect(screen.getByText('Priorité').nextElementSibling).toHaveTextContent('Basse')
    expect(screen.getByRole('combobox', { name: 'Nouvelle priorité' })).toHaveValue('CRITICAL')
    expect(screen.getByRole('button', { name: 'Modifier la priorité' })).toBeEnabled()
  },
)

test.each(['assign', 'priority'] as const)(
  'réévalue les actions après un conflit sur %s',
  async (action) => {
    const user = userEvent.setup()
    let reads = 0
    let writes = 0
    const agent = crypto.randomUUID()
    server.use(
      http.get(env.apiBasePath + detail, () =>
        HttpResponse.json(
          ++reads === 1
            ? { ...unassigned, priority: 'LOW' }
            : {
                ...unassigned,
                status: 'CLOSED',
                priority: 'HIGH',
                assignedTo: agent,
                assignedToName: 'Lina Martin',
              },
        ),
      ),
      http.patch(env.apiBasePath + detail + '/' + action, () => {
        writes++
        return new HttpResponse(null, { status: 409 })
      }),
    )
    visit(detail, 'AGENT')
    await screen.findByRole('button', { name: 'Passer en cours' })
    if (action === 'assign') await user.click(screen.getByRole('button', { name: 'M’affecter' }))
    else {
      await user.selectOptions(
        screen.getByRole('combobox', { name: 'Nouvelle priorité' }),
        'CRITICAL',
      )
      await user.click(screen.getByRole('button', { name: 'Modifier la priorité' }))
    }
    expect(await screen.findByRole('alert')).toHaveTextContent(/conflit/i)
    expect(screen.getByText('Lina Martin')).toBeVisible()
    expect(screen.getByText('Priorité').nextElementSibling).toHaveTextContent('Haute')
    expect(screen.getByRole('button', { name: 'Rouvrir le ticket' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Passer en cours' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Retirer l’agent' })).toBeEnabled()
    expect(reads).toBe(2)
    expect(writes).toBe(1)
  },
)

test('une réponse tardive ne rétablit pas l’ancien statut dans les listes et statistiques', async () => {
  const client = createQueryClient()
  const keys = queryKeys(account.id)
  const other = queryKeys(crypto.randomUUID())
  const user = userEvent.setup()
  const updated = { ...unassigned, status: 'IN_PROGRESS' }
  const list = keys.tickets({ status: 'OPEN', page: 1 })
  const inactive = keys.tickets({ priority: 'LOW' })
  client.setQueryData(inactive, { items: [unassigned] })
  client.setQueryData(other.dashboard, { open: 1 })
  client.setQueryData(other.tickets(), { items: [unassigned] })
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  function observe<T>(queryKey: readonly unknown[], old: T, fresh: T) {
    let reads = 0
    const observer = new QueryObserver(client, {
      queryKey,
      queryFn: async () => {
        if (++reads === 1) {
          await pending
          return old
        }
        return fresh
      },
    })
    return observer.subscribe(() => {})
  }
  const stop = [
    observe(keys.tickets(), { items: [unassigned] }, { items: [updated] }),
    observe(list, { items: [unassigned] }, { items: [] }),
    observe(keys.dashboard, { open: 1 }, { open: 0 }),
  ]
  server.use(http.patch(statusUrl, () => HttpResponse.json(updated)))
  visitAssignment('AGENT', client)
  try {
    await user.click(await screen.findByRole('button', { name: 'Passer en cours' }))
    expect(await screen.findByText('En cours')).toBeVisible()
    release()
    await act(async () => {
      await pending
    })
    expect(client.getQueryData(keys.tickets())).toEqual({ items: [updated] })
    expect(client.getQueryData(list)).toEqual({ items: [] })
    expect(client.getQueryData(keys.dashboard)).toEqual({ open: 0 })
    expect(client.getQueryState(inactive)?.isInvalidated).toBe(true)
    expect(client.getQueryState(other.dashboard)?.isInvalidated).toBe(false)
    expect(client.getQueryState(other.tickets())?.isInvalidated).toBe(false)
  } finally {
    release()
    stop.forEach((unsubscribe) => unsubscribe())
  }
})

test('un PATCH tardif ne remplace pas le statut plus récent lu pendant la modification', async () => {
  const user = userEvent.setup()
  const client = createQueryClient()
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  let current = 'OPEN'
  server.use(
    http.get(env.apiBasePath + detail, () => HttpResponse.json({ ...unassigned, status: current })),
    http.patch(statusUrl, async () => {
      await pending
      return HttpResponse.json({ ...unassigned, status: 'IN_PROGRESS' })
    }),
  )
  visit(detail, 'AGENT', undefined, client)
  await user.click(await screen.findByRole('button', { name: 'Passer en cours' }))
  try {
    current = 'RESOLVED'
    await act(async () => {
      await client.invalidateQueries({ queryKey: queryKeys(account.id).ticketView(ticket) })
    })
    expect(await screen.findByText('Résolu')).toBeVisible()
  } finally {
    release()
  }
  expect(await screen.findByText('Statut mis à jour.')).toBeVisible()
  expect(client.getQueryData([...queryKeys(account.id).ticketView(ticket), 'AGENT'])).toMatchObject(
    { status: 'RESOLVED' },
  )
  expect(screen.getByText('Résolu')).toBeVisible()
  expect(screen.queryByText('En cours')).toBeNull()
})

const threadUrl = env.apiBasePath + detail + '/comments'
const closedTicket = http.get(env.apiBasePath + detail, () =>
  HttpResponse.json({ id: ticket, createdBy: account.id, status: 'CLOSED' }),
)

test.each(['CUSTOMER', 'AGENT', 'ADMIN'] as const)(
  'conserve pour %s l’ordre du fil après clôture, même à date égale',
  async (role) => {
    const requests: string[] = []
    const items = ['Premier', 'Deuxième', '<b>Suite</b>\nMerci'].map((content, index) => ({
      id: '00000000-0000-4000-8000-00000000000' + [1, 2, 0][index],
      ticketId: ticket.toUpperCase(),
      createdAt: index < 2 ? '2026-03-01T10:00:00Z' : '2026-03-01T10:00:01Z',
      content,
    }))
    server.use(
      closedTicket,
      http.get(threadUrl, ({ request }) => {
        requests.push(new URL(request.url).search)
        return HttpResponse.json({ items })
      }),
    )
    visit(detail, role)
    const thread = within(await screen.findByRole('region', { name: 'Fil de discussion' }))
    const messages = await thread.findAllByRole('listitem')
    expect(messages.map((message) => within(message).getByRole('paragraph').textContent)).toEqual(
      items.map((item) => item.content),
    )
    expect(requests).toEqual(['?page=0&size=20'])
  },
)

test('rejette les messages d’un autre ticket puis permet de recharger le fil seul', async () => {
  const user = userEvent.setup()
  server.use(
    closedTicket,
    http.get(
      threadUrl,
      () =>
        HttpResponse.json({
          items: [{ ticketId: crypto.randomUUID(), content: 'Autre discussion' }],
        }),
      { once: true },
    ),
  )
  visit(detail, 'AGENT')
  expect(await screen.findByText('Impossible de charger les commentaires.')).toBeVisible()
  expect(screen.queryByText('Autre discussion')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText('Aucun commentaire pour le moment.')).toBeVisible()
})

test.each(['CUSTOMER', 'AGENT', 'ADMIN'] as const)(
  'envoie uniquement le contenu nettoyé après clôture pour %s',
  async (role) => {
    const user = userEvent.setup()
    const bodies: unknown[] = []
    const content = '💬'.repeat(1998) + '\nA'
    server.use(
      closedTicket,
      http.get(threadUrl, () => HttpResponse.json({ items: bodies })),
      http.post(threadUrl, async ({ request }) => {
        const body = await request.json()
        bodies.push(body)
        return HttpResponse.json(body, { status: 201 })
      }),
    )
    visit(detail, role)
    await screen.findByText('Aucun commentaire pour le moment.')
    const input = screen.getByRole('textbox', { name: 'Votre commentaire' })
    const send = screen.getByRole('button', { name: 'Envoyer le commentaire' })
    await user.click(input)
    await user.paste('  \n ')
    expect(send).toBeDisabled()
    await user.paste(content + 'B')
    expect(send).toBeDisabled()
    expect(input).toBeInvalid()
    await user.keyboard('{Backspace}')
    await user.paste('  ')
    expect(send).toBeEnabled()
    await user.tab()
    expect(send).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(await screen.findByText('Commentaire envoyé.')).toBeVisible()
    expect(bodies).toEqual([{ content }])
    expect(input).toHaveValue('')
    const thread = within(screen.getByRole('region', { name: 'Fil de discussion' }))
    expect((await thread.findByRole('paragraph')).textContent).toBe(content)
  },
)

test('conserve le brouillon après échec réseau et revérification des droits', async () => {
  const user = userEvent.setup()
  let posts = 0
  server.use(
    closedTicket,
    http.post(threadUrl, () => {
      posts++
      return HttpResponse.error()
    }),
  )
  visit(detail, 'CUSTOMER')
  const input = await screen.findByRole('textbox', { name: 'Votre commentaire' })
  await user.type(input, '💬')
  await user.click(screen.getByRole('button', { name: 'Envoyer le commentaire' }))
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(posts).toBe(1)
  expect(input).toHaveValue('💬')
  await user.type(input, ' suite')
  try {
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
  } finally {
    focusManager.setFocused(undefined)
  }
  expect(await screen.findByRole('textbox', { name: 'Votre commentaire' })).toHaveValue('💬 suite')
})

test('identifie les auteurs, affiche la date locale et laisse le HTML inerte', async () => {
  const other = crypto.randomUUID()
  const createdAt = '2026-07-01T23:45:00.123456Z'
  const content = '<img src=x onerror="alert(1)">'
  server.use(
    closedTicket,
    http.get(threadUrl, () =>
      HttpResponse.json({
        items: [
          { authorId: account.id.toUpperCase(), authorName: account.name, createdAt, content },
          { authorId: other, authorName: '  <b>Élodie</b>  ', createdAt, content: 'Réponse' },
          { authorId: other, authorName: '   ', createdAt: 'invalide', content: 'Sans nom' },
          { authorId: other, content: 'Sans métadonnées' },
        ],
      }),
    ),
  )
  visit(detail, 'CUSTOMER')
  const thread = within(await screen.findByRole('region', { name: 'Fil de discussion' }))
  const [first, second, third, fourth] = await thread.findAllByRole('listitem')
  expect(within(first).getByText('Vous')).toBeVisible()
  expect(within(first).getByText(content)).toBeVisible()
  expect(first.querySelector('img')).toBeNull()
  const time = within(first).getByRole('time')
  expect(time).toHaveAttribute('datetime', createdAt)
  expect(time.textContent).toBe(
    new Date(createdAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }),
  )
  expect(within(second).getByText('<b>Élodie</b>')).toBeVisible()
  expect(second.querySelector('b')).toBeNull()
  expect(thread.queryByText(other)).toBeNull()
  expect(thread.queryByText(account.name)).toBeNull()
  expect(within(fourth).getByText('Auteur inconnu')).toBeVisible()
  expect(within(third).getByText('Auteur inconnu')).toBeVisible()
  expect(within(third).getByText('Date indisponible')).toBeVisible()
})

test('pagine le fil au clavier et rejoint la dernière page recalculée après chaque envoi', async () => {
  const user = userEvent.setup()
  const items = Array.from({ length: 40 }, (_, i) => ({ content: 'Message ' + (i + 1) }))
  const pages: number[] = []
  server.use(
    closedTicket,
    http.get(threadUrl, ({ request }) => {
      const params = new URL(request.url).searchParams
      const page = Number(params.get('page'))
      const size = Number(params.get('size'))
      pages.push(page)
      return HttpResponse.json({
        page,
        size,
        totalPages: Math.ceil(items.length / size),
        items: items.slice(page * size, (page + 1) * size),
      })
    }),
    http.post(threadUrl, async ({ request }) => {
      const item = (await request.json()) as { content: string }
      items.push(item)
      return HttpResponse.json(item, { status: 201 })
    }),
  )
  visit(detail, 'CUSTOMER')
  const thread = within(await screen.findByRole('region', { name: 'Fil de discussion' }))
  expect(await thread.findByText('Page 1 sur 2')).toBeVisible()
  expect(thread.getByRole('button', { name: 'Précédente' })).toBeDisabled()
  const input = thread.getByRole('textbox')
  await user.type(input, 'Mon commentaire')
  thread.getByRole('button', { name: 'Suivante' }).focus()
  await user.keyboard('{Enter}')
  expect(await thread.findByText('Message 21')).toBeVisible()
  expect(thread.getByRole('heading')).toHaveFocus()
  expect(thread.getByRole('button', { name: 'Suivante' })).toBeDisabled()
  await user.click(thread.getByRole('button', { name: 'Précédente' }))
  expect(await thread.findByText('Message 1')).toBeVisible()
  expect(input).toHaveValue('Mon commentaire')
  await user.click(thread.getByRole('button', { name: 'Envoyer le commentaire' }))
  expect(await thread.findByText('Page 3 sur 3')).toBeVisible()
  expect(thread.getAllByRole('listitem')).toHaveLength(1)
  expect(thread.getByText('Mon commentaire')).toBeVisible()
  await user.type(input, 'Réponse suivante')
  await user.click(thread.getByRole('button', { name: 'Envoyer le commentaire' }))
  expect(await thread.findByText('Réponse suivante')).toBeVisible()
  expect(thread.getAllByRole('listitem')).toHaveLength(2)
  expect(pages).toEqual([0, 1, 0, 0, 2, 0, 2])
})

test.each([403, 404])(
  'une lecture refusée (%i) efface toutes les pages du fil concerné',
  async (status) => {
    const client = createQueryClient()
    const keys = queryKeys(account.id)
    const other = queryKeys(crypto.randomUUID()).comments(ticket)
    client.setQueryData(other, { items: [] })
    const user = userEvent.setup()
    let reads = 0
    server.use(
      closedTicket,
      http.get(threadUrl, () => {
        reads++
        return reads === 1
          ? HttpResponse.json({ items: [{ content: 'Message privé' }] })
          : HttpResponse.json({ detail: 'Erreur privée' }, { status })
      }),
    )
    visit(detail, 'CUSTOMER', undefined, client)
    expect(await screen.findByText('Message privé')).toBeVisible()
    await user.type(screen.getByRole('textbox', { name: 'Votre commentaire' }), 'Brouillon privé')
    client.setQueryData(keys.comments(ticket, { page: 3 }), { items: [{ content: 'Autre page' }] })
    await act(async () => {
      await client.invalidateQueries({ queryKey: keys.comments(ticket) })
    })
    expect(await screen.findByText('Cette discussion est indisponible.')).toBeVisible()
    expect(screen.queryByText(/privé/)).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'Votre commentaire' })).toBeNull()
    expect(client.getQueriesData({ queryKey: keys.comments(ticket) })).toEqual([])
    expect(client.getQueryData(other)).toEqual({ items: [] })
    expect(reads).toBe(2)
  },
)

test('masque les messages pendant la relecture et conserve le brouillon pour réessayer', async () => {
  const client = createQueryClient()
  const user = userEvent.setup()
  let finish!: () => void
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  let reads = 0
  server.use(
    closedTicket,
    http.get(threadUrl, async () => {
      if (++reads === 1) return HttpResponse.json({ items: [{ content: 'Ancien message' }] })
      if (reads === 2) {
        await pending
        return new HttpResponse(null, { status: 400 })
      }
      return HttpResponse.json({ items: [{ content: 'Fil actualisé' }] })
    }),
  )
  visit(detail, 'CUSTOMER', undefined, client)
  await screen.findByText('Ancien message')
  const input = screen.getByRole('textbox', { name: 'Votre commentaire' })
  await user.type(input, 'À garder')
  try {
    void client.invalidateQueries({ queryKey: queryKeys(account.id).comments(ticket) })
    expect(await screen.findByText('Chargement des commentaires…')).toBeVisible()
    expect(screen.queryByText('Ancien message')).toBeNull()
  } finally {
    finish()
  }
  await user.click(await screen.findByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText('Fil actualisé')).toBeVisible()
  expect(input).toHaveValue('À garder')
})

test('un autre compte de même rôle ne récupère pas la saisie après une panne réseau', async () => {
  const user = userEvent.setup()
  server.use(
    closedTicket,
    http.post(threadUrl, () => HttpResponse.error()),
  )
  const changeAccount = visit(detail, 'AGENT')
  await user.type(await screen.findByRole('textbox', { name: 'Votre commentaire' }), 'Privé')
  await user.click(screen.getByRole('button', { name: 'Envoyer le commentaire' }))
  await screen.findByText(/Impossible de joindre le serveur/)
  changeAccount('AGENT', crypto.randomUUID())
  expect(await screen.findByRole('textbox', { name: 'Votre commentaire' })).toHaveValue('')
  expect(screen.queryByText(/Impossible de joindre le serveur/)).toBeNull()
})

const statsUrl = env.apiBasePath + '/dashboard/stats'
const stats = {
  total: 12345,
  byStatus: { OPEN: 0, IN_PROGRESS: 5, RESOLVED: 27 },
  unassignedActive: 3,
}

test.each(['AGENT', 'ADMIN'] as const)(
  'affiche les quatre indicateurs du serveur pour %s',
  async (role) => {
    const client = createQueryClient()
    server.use(http.get(statsUrl, () => HttpResponse.json(stats)))
    visit('/dashboard', role, undefined, client)
    expect(screen.getByText('Chargement des indicateurs…')).toBeVisible()
    const region = within(await screen.findByRole('region', { name: 'Indicateurs des tickets' }))
    expect(region.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Total des tickets',
      'Tickets ouverts',
      'Tickets résolus',
      'Actifs non affectés',
    ])
    expect(
      region
        .getAllByRole('paragraph')
        .slice(0, 4)
        .map((p) => p.textContent),
    ).toEqual(['12\u202f345', '0', '27', '3'])
    expect(client.getQueryData(queryKeys(account.id).dashboard)).toEqual(stats)
    expect(screen.getByRole('link', { name: 'Voir les tickets' })).toHaveAttribute(
      'href',
      '/tickets',
    )
  },
)

test('affiche la charge des agents avec les zéros et les compteurs invalides', async () => {
  const workloads = [
    { agentId: crypto.randomUUID(), active: 2 },
    { agentId: crypto.randomUUID(), active: 0 },
    { agentId: crypto.randomUUID(), active: -1 },
    {},
  ]
  server.use(http.get(statsUrl, () => HttpResponse.json({ ...stats, workloads })))
  visit('/dashboard', 'AGENT')
  const table = within(await screen.findByRole('table', { name: 'Charge des agents' }))
  expect(table.getAllByRole('rowheader').map((cell) => cell.textContent)).toEqual([
    workloads[0].agentId,
    workloads[1].agentId,
    workloads[2].agentId,
    'Agent inconnu',
  ])
  expect(table.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
    '2',
    '0',
    'Indisponible',
    'Indisponible',
  ])
})

test.each([
  [[], 'Aucun agent à afficher.'],
  [undefined, 'Charge indisponible.'],
] as const)('distingue la charge des agents vide ou absente (%j)', async (workloads, message) => {
  server.use(http.get(statsUrl, () => HttpResponse.json({ ...stats, workloads })))
  visit('/dashboard', 'ADMIN')
  expect(await screen.findByText(message)).toBeVisible()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

test('distingue zéro des valeurs absentes ou invalides après une nouvelle tentative', async () => {
  const user = userEvent.setup()
  server.use(
    http.get(statsUrl, () => new HttpResponse(null, { status: 400 }), { once: true }),
    http.get(statsUrl, () =>
      HttpResponse.json({ total: 0, byStatus: { OPEN: -1 }, unassignedActive: '0' }),
    ),
  )
  visit('/dashboard', 'ADMIN')
  expect(await screen.findByText('Impossible de charger les indicateurs.')).toBeVisible()
  expect(screen.queryByText('Total des tickets')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText('0')).toBeVisible()
  const indicators = within(screen.getByRole('region', { name: 'Indicateurs des tickets' }))
  expect(indicators.getAllByText('Indisponible')).toHaveLength(3)
})

test('ne demande aucune statistique pour un client', async () => {
  let calls = 0
  server.use(
    http.get(statsUrl, () => {
      calls++
      return HttpResponse.json(stats)
    }),
  )
  visit('/dashboard', 'CUSTOMER')
  await screen.findByText('/403')
  expect(calls).toBe(0)
})

test('masque les statistiques en cache quand le serveur refuse l’accès', async () => {
  const client = createQueryClient()
  const keys = queryKeys(account.id)
  client.setQueryData(keys.dashboard, stats)
  client.setQueryData(keys.tickets(), { items: [] })
  server.use(http.get(statsUrl, () => new HttpResponse(null, { status: 403 })))
  visit('/dashboard', 'AGENT', undefined, client)
  expect(screen.queryByText('Total des tickets')).toBeNull()
  await screen.findByText('/403')
  expect(client.getQueryData(keys.tickets())).toBeUndefined()
  expect(screen.queryByText('Total des tickets')).toBeNull()
})

test('affiche la répartition par statut en texte dans l’ordre métier, y compris le zéro', async () => {
  let calls = 0
  server.use(
    http.get(statsUrl, () => {
      calls++
      return HttpResponse.json({
        total: 1247,
        byStatus: { CLOSED: 1234, RESOLVED: 9, OPEN: 4, IN_PROGRESS: 0 },
      })
    }),
  )
  visit('/dashboard', 'AGENT')
  const region = await screen.findByRole('region', { name: 'Répartition par statut' })
  const chart = within(region)
  expect(chart.getAllByRole('term').map((node) => node.textContent)).toEqual([
    'Ouvert',
    'En cours',
    'Résolu',
    'Clôturé',
  ])
  expect(chart.getAllByRole('definition').map((node) => node.textContent)).toEqual([
    '4',
    '0',
    '9',
    '1\u202f234',
  ])
  await waitFor(() => expect(region.querySelector('svg')).not.toBeNull(), { timeout: 5000 })
  expect(calls).toBe(1)
})

test.each([
  [
    { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 },
    'Aucun ticket pour le moment.',
    ['0', '0', '0', '0'],
  ],
  [
    { OPEN: 0, RESOLVED: 2, CLOSED: -1 },
    'Données incomplètes',
    ['0', 'Indisponible', '2', 'Indisponible'],
  ],
] as const)('conserve la légende sans diagramme pour %j', async (byStatus, message, values) => {
  server.use(http.get(statsUrl, () => HttpResponse.json({ byStatus })))
  visit('/dashboard', 'ADMIN')
  const region = await screen.findByRole('region', { name: 'Répartition par statut' })
  expect(within(region).getByText(message)).toBeVisible()
  expect(
    within(region)
      .getAllByRole('definition')
      .map((node) => node.textContent),
  ).toEqual(values)
  expect(region.querySelector('svg')).toBeNull()
})

test('trace les priorités de basse à critique avec la même requête que les statuts', async () => {
  let calls = 0
  server.use(
    http.get(env.apiBasePath + '/tickets', () => HttpResponse.json({ items: [unassigned] })),
    http.get(statsUrl, () => {
      calls++
      return HttpResponse.json({
        total: 54,
        byStatus: { OPEN: 10, IN_PROGRESS: 12, RESOLVED: 30, CLOSED: 2 },
        byPriority: { CRITICAL: 2, HIGH: 0, MEDIUM: 42, LOW: 10 },
      })
    }),
  )
  visit('/dashboard', 'AGENT')
  const priority = await screen.findByRole('region', { name: 'Répartition par priorité' })
  const status = screen.getByRole('region', { name: 'Répartition par statut' })
  expect(
    within(priority)
      .getAllByRole('term')
      .map((node) => node.textContent),
  ).toEqual(['Basse', 'Moyenne', 'Haute', 'Critique'])
  expect(
    within(priority)
      .getAllByRole('definition')
      .map((node) => node.textContent),
  ).toEqual(['10', '42', '0', '2'])
  await waitFor(
    () => {
      expect(priority.querySelector('svg')).not.toBeNull()
      expect(status.querySelector('svg')).not.toBeNull()
    },
    { timeout: 5000 },
  )
  for (const chart of [status, priority]) {
    expect(chart.querySelector('[aria-hidden="true"] [tabindex="0"]')).toBeNull()
  }
  const list = await screen.findByRole('region', { name: 'Liste des tickets' })
  screen.getByRole('link', { name: 'Voir les tickets' }).focus()
  await userEvent.setup().tab()
  expect(list).toHaveFocus()
  expect(calls).toBe(1)
})

test.each([
  [
    { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 },
    'Aucun ticket pour le moment.',
    ['0', '0', '0', '0'],
  ],
  [
    { LOW: 3, MEDIUM: -1, HIGH: 0 },
    'Données incomplètes',
    ['3', 'Indisponible', '0', 'Indisponible'],
  ],
] as const)(
  'affiche les priorités sans diagramme ni calcul invalide pour %j',
  async (byPriority, message, values) => {
    server.use(http.get(statsUrl, () => HttpResponse.json({ byPriority })))
    visit('/dashboard', 'ADMIN')
    const region = await screen.findByRole('region', { name: 'Répartition par priorité' })
    expect(within(region).getByText(message)).toBeVisible()
    expect(
      within(region)
        .getAllByRole('definition')
        .map((node) => node.textContent),
    ).toEqual(values)
    expect(region.querySelector('svg')).toBeNull()
    expect(region).not.toHaveTextContent(/NaN|Infinity/)
  },
)

const recentUrl = env.apiBasePath + '/tickets'

test('actualise les cinq tickets récents et les indicateurs indépendamment des erreurs partielles', async () => {
  const user = userEvent.setup()
  const requests: URLSearchParams[] = []
  let calls = 0
  server.use(
    http.get(statsUrl, () =>
      ++calls === 2 ? new HttpResponse(null, { status: 400 }) : HttpResponse.json(stats),
    ),
    http.get(recentUrl, ({ request }) => {
      requests.push(new URL(request.url).searchParams)
      if (requests.length === 1) return HttpResponse.json({ items: null })
      if (requests.length === 2) return HttpResponse.json({ items: [] })
      return HttpResponse.json({
        items: Array.from({ length: 6 }, (_, i) => ({
          ...unassigned,
          title: 'Incident ' + i,
          id: crypto.randomUUID(),
        })),
      })
    }),
  )
  visit('/dashboard', 'ADMIN')
  const region = within(screen.getByRole('region', { name: 'Tickets récents' }))
  expect(await region.findByText('Impossible de charger les tickets récents.')).toBeVisible()
  expect(await screen.findByText('Total des tickets')).toBeVisible()
  await user.click(region.getByRole('button', { name: 'Réessayer' }))
  expect(await region.findByText('Aucun ticket récent.')).toBeVisible()
  expect(calls).toBe(1)
  await user.click(screen.getByRole('button', { name: 'Actualiser' }))
  expect(await screen.findByText('Impossible de charger les indicateurs.')).toBeVisible()
  expect(await region.findAllByRole('link')).toHaveLength(5)
  expect(region.queryByText('Incident 5')).toBeNull()
  expect(requests).toHaveLength(3)
  for (const params of requests)
    expect(Object.fromEntries(params)).toEqual({ sort: 'createdAt,desc', size: '5' })
  await user.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText('Total des tickets')).toBeVisible()
  expect(requests).toHaveLength(3)
})

test('retrouve les tickets récents et les indicateurs à jour après résolution', async () => {
  const user = userEvent.setup()
  let data = { ...unassigned, status: 'IN_PROGRESS', assignedTo: account.id }
  server.use(
    http.get(statsUrl, () =>
      HttpResponse.json({ byStatus: { RESOLVED: data.status === 'RESOLVED' ? 1 : 0 } }),
    ),
    http.get(recentUrl, () => HttpResponse.json({ items: [data] })),
    http.get(env.apiBasePath + detail, () => HttpResponse.json(data)),
    http.patch(statusUrl, () => {
      data = { ...data, status: 'RESOLVED' }
      return HttpResponse.json(data)
    }),
  )
  render(
    <QueryClientProvider client={createQueryClient()}>
      <CurrentUser.Provider value={{ ...account, role: 'AGENT' }}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Link to="/dashboard">Tableau de bord</Link>
          <AppRoutes />
        </MemoryRouter>
      </CurrentUser.Provider>
    </QueryClientProvider>,
  )
  await user.click(await screen.findByRole('link', { name: /VPN/ }))
  await user.click(await screen.findByRole('button', { name: 'Marquer comme résolu' }))
  await screen.findByText('Résolu')
  await user.click(screen.getByRole('link', { name: 'Tableau de bord' }))
  expect(
    await within(await screen.findByRole('region', { name: 'Tickets récents' })).findByText(
      'Résolu',
    ),
  ).toBeVisible()
  expect(
    await within(await screen.findByRole('region', { name: 'Indicateurs des tickets' })).findByText(
      '1',
    ),
  ).toBeVisible()
})

test('refuse le tableau de bord si les tickets récents renvoient 403', async () => {
  server.use(http.get(recentUrl, () => new HttpResponse(null, { status: 403 })))
  visit('/dashboard', 'AGENT')
  await screen.findByText('/403')
  expect(screen.queryByText('Tickets récents')).toBeNull()
})

const usersUrl = env.apiBasePath + '/users'

test.each(['CUSTOMER', 'AGENT'] as const)(
  'refuse la liste des utilisateurs sans requête pour %s',
  async (role) => {
    let calls = 0
    server.use(
      http.get(usersUrl, () => {
        calls++
        return HttpResponse.json({ items: [account] })
      }),
    )
    visit('/admin/users', role)
    await screen.findByText('/403')
    expect(calls).toBe(0)
    expect(screen.queryByText(account.email)).toBeNull()
  },
)

test('affiche les utilisateurs dans l’ordre du serveur et traite les noms comme du texte', async () => {
  server.use(
    http.get(usersUrl, () =>
      HttpResponse.json({
        items: [
          { ...account, name: '<b>Zoé</b>', role: 'ADMIN', createdAt: '2024-02-29T23:50:00Z' },
          { name: 'Alice', role: 'AGENT', createdAt: 'invalide' },
          { name: 'Luc', role: 'CUSTOMER' },
        ],
      }),
    ),
  )
  visit('/admin/users', 'ADMIN')
  expect(screen.getByText('Chargement des utilisateurs…')).toBeVisible()
  const table = within(await screen.findByRole('table', { name: 'Liste des utilisateurs' }))
  expect(
    table
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0].textContent),
  ).toEqual(['<b>Zoé</b>', 'Alice', 'Luc'])
  for (const text of [account.email, 'Administrateur', 'Agent', 'Client', '29 février 2024'])
    expect(table.getByText(text)).toBeVisible()
  expect(table.getAllByText('Date indisponible')).toHaveLength(2)
})

test('relance la liste des utilisateurs invalide et distingue une réponse vide', async () => {
  server.use(http.get(usersUrl, () => HttpResponse.json({ items: [null] }), { once: true }))
  visit('/admin/users', 'ADMIN')
  await userEvent.setup().click(await screen.findByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText('Aucun utilisateur à afficher.')).toBeVisible()
})

test('masque les utilisateurs en cache et purge les autres pages après un refus', async () => {
  const client = createQueryClient()
  const keys = queryKeys(account.id)
  client.setQueryData(keys.users({ page: 0, size: 20 }), { items: [account] })
  client.setQueryData(keys.users({ page: 1, size: 20 }), { items: [account] })
  server.use(http.get(usersUrl, () => new HttpResponse(null, { status: 403 })))
  visit('/admin/users', 'ADMIN', undefined, client)
  expect(screen.queryByText(account.email)).toBeNull()
  await screen.findByText('/403')
  await waitFor(() => expect(client.getQueriesData({ queryKey: keys.userLists })).toHaveLength(0))
})

test('pagine les utilisateurs au clavier entre première et dernière page sans tri local', async () => {
  const user = userEvent.setup()
  const requests: Record<string, string>[] = []
  server.use(
    http.get(usersUrl, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams)
      requests.push(params)
      return HttpResponse.json(
        params.page === '0'
          ? { items: [{ id: ticket, name: 'Zoé' }], totalPages: 2 }
          : {
              items: [
                { id: '00000000-0000-4000-8000-000000000001', name: 'Yves' },
                { id: '00000000-0000-4000-8000-000000000002', name: 'Alice' },
              ],
              totalElements: 22,
            },
      )
    }),
  )
  visit('/admin/users', 'ADMIN')
  await screen.findByText('Page 1 sur 2')
  expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled()
  screen.getByRole('button', { name: 'Suivant' }).focus()
  await user.keyboard('{Enter}')
  await screen.findByText('Page 2 sur 2')
  expect(screen.getByRole('heading', { name: 'Utilisateurs' })).toHaveFocus()
  expect(screen.queryByText('Zoé')).toBeNull()
  expect(
    screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0].textContent),
  ).toEqual(['Yves', 'Alice'])
  expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  expect(await screen.findByText('Zoé')).toBeVisible()
  expect(requests).toEqual(['0', '1', '0'].map((page) => ({ page, size: '20' })))
})

test('permet de revenir depuis une page vide des utilisateurs', async () => {
  const user = userEvent.setup()
  server.use(
    http.get(usersUrl, ({ request }) =>
      HttpResponse.json(
        new URL(request.url).searchParams.get('page') === '0'
          ? { items: [account], totalPages: 2 }
          : { items: [], totalPages: 1 },
      ),
    ),
  )
  visit('/admin/users', 'ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Suivant' }))
  expect(await screen.findByText('Aucun utilisateur à afficher.')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled()
  expect(screen.getByText('Page 2')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  expect(await screen.findByText(account.email)).toBeVisible()
})

test('un refus du répertoire purge les données privées et quitte le détail', async () => {
  const client = createQueryClient()
  const keys = queryKeys(account.id)
  client.setQueryData(keys.dashboard, { total: 1 })
  server.use(http.get(env.apiBasePath + '/agents', () => new HttpResponse(null, { status: 403 })))
  visitAssignment('AGENT', client)
  await screen.findByText('/403')
  expect(client.getQueryData(keys.dashboard)).toBeUndefined()
  expect(client.getQueryData(keys.agents)).toBeUndefined()
  expect(screen.queryByText('VPN')).toBeNull()
})

test('permet de recharger une liste indisponible puis signale un répertoire vide', async () => {
  const user = userEvent.setup()
  server.use(
    http.get(env.apiBasePath + '/agents', () =>
      HttpResponse.json({ items: [], page: 0, totalPages: 0 }),
    ),
  )
  server.use(
    http.get(env.apiBasePath + '/agents', () => new HttpResponse(null, { status: 400 }), {
      once: true,
    }),
  )
  visitAssignment('ADMIN')
  await user.click(await screen.findByRole('button', { name: 'Recharger les agents' }))
  expect(await screen.findByText('Aucun agent disponible.')).toBeVisible()
  expect(screen.getByLabelText('Agent à affecter')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Affecter' })).toBeDisabled()
})

test('retire le choix devenu inéligible après un conflit d’affectation', async () => {
  const user = userEvent.setup()
  server.use(
    http.patch(assignUrl, () => {
      server.use(
        http.get(env.apiBasePath + '/agents', () =>
          HttpResponse.json({ items: [], page: 0, totalPages: 0 }),
        ),
      )
      return new HttpResponse(null, { status: 409 })
    }),
  )
  visitAssignment('ADMIN')
  await screen.findByRole('option', { name: 'Alex' })
  await user.selectOptions(screen.getByLabelText('Agent à affecter'), agentId)
  await user.click(screen.getByRole('button', { name: 'Affecter' }))
  expect(await screen.findByText('Aucun agent disponible.')).toBeVisible()
  expect(screen.queryByRole('option', { name: 'Alex' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Affecter' })).toBeDisabled()
})
