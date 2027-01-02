import { mockAgents } from '@/test/agents'
import { QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'
import { createQueryClient } from '@/app/queryClient'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { TicketListPage } from './TicketListPage'

beforeEach(mockAgents)

const endpoint = env.apiBasePath + '/tickets'
const userId = crypto.randomUUID()
function CurrentUrl() {
  const { search, hash } = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output data-testid="url">{search + hash}</output>
      <button onClick={() => navigate(-1)}>Historique précédent</button>
      <button onClick={() => navigate(1)}>Historique suivant</button>
    </>
  )
}

function mount(search = '', role: 'AGENT' | 'ADMIN' | 'CUSTOMER' = 'CUSTOMER') {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={['/tickets' + search]}>
        <TicketListPage role={role} userId={userId} />
        <CurrentUrl />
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
            createdBy: other,
            createdByName: '  Lina Martin  ',
            assignedTo: userId.toUpperCase(),
            assignedToName: 'Mon nom',
          },
          {
            title: 'Compte',
            createdBy: userId.toUpperCase(),
            createdByName: 'Mon nom',
            assignedTo: null,
            assignedToName: null,
          },
          { title: 'Accès', assignedTo: other, assignedToName: 'Alex Dupont' },
        ],
      })
    }),
  )
  mount('?status=IN_PROGRESS&page=1&size=999&secret=test')
  expect(screen.getByText('Chargement des tickets…')).toBeVisible()
  const link = await screen.findByRole('link', { name: /Écran noir/ }, { timeout: 5000 })
  expect(link.getAttribute('href')).toContain('/tickets/' + id)
  expect(params).toBe('?status=IN_PROGRESS&page=1')
  expect(screen.getByText('23')).toBeVisible()
  const table = within(screen.getByRole('table'))
  for (const label of [
    'En cours',
    'Haute',
    '4 mars 2026',
    'Vous',
    'Non affecté',
    'Créé par Vous',
    'Créé par Lina Martin',
    'Alex Dupont',
  ])
    expect(table.getByText(label)).toBeVisible()
  expect(table.queryByText(other)).toBeNull()
  expect(table.queryByText(/Mon nom/)).toBeNull()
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

test('attend 300 ms après la dernière frappe et conserve les caractères littéraux et les filtres', async () => {
  const requests: URLSearchParams[] = []
  server.use(
    http.get(endpoint, ({ request }) => {
      requests.push(new URL(request.url).searchParams)
      return HttpResponse.json({ items: [] })
    }),
  )
  mount('?status=OPEN&page=4&q=initial#liste')
  await screen.findByText('Aucun ticket pour cette sélection.')
  const field = screen.getByRole('searchbox', { name: 'Rechercher des tickets' })
  const url = screen.getByTestId('url')
  expect(field).toHaveValue('initial')
  vi.useFakeTimers()
  try {
    fireEvent.change(field, { target: { value: 'Éc' } })
    act(() => {
      vi.advanceTimersByTime(250)
    })
    fireEvent.change(field, { target: { value: '  Écran  50%_  ' } })
    act(() => {
      vi.advanceTimersByTime(299)
    })
    expect(url.textContent).toBe('?status=OPEN&page=4&q=initial#liste')
    expect(requests).toHaveLength(1)
    await act(async () => {
      vi.advanceTimersByTime(1)
      vi.useRealTimers()
    })
    expect(url.textContent).toBe('?status=OPEN&q=%C3%89cran++50%25_#liste')
  } finally {
    vi.useRealTimers()
  }
  await screen.findByText('Aucun ticket pour cette sélection.')
  expect(requests.map((params) => Object.fromEntries(params))).toEqual([
    { q: 'initial', status: 'OPEN', page: '4' },
    { q: 'Écran  50%_', status: 'OPEN' },
  ])
  fireEvent.change(field, { target: { value: '😀'.repeat(101) } })
  expect(field).toBeInvalid()
  fireEvent.change(field, { target: { value: '   ' } })
  await screen.findByText('Aucun ticket pour cette sélection.')
  expect(url.textContent).toBe('?status=OPEN#liste')
  expect(requests.at(-1)?.has('q')).toBe(false)
})

test('une réponse tardive ne remplace pas les résultats de la nouvelle recherche', async () => {
  let finish!: () => void
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  let old: AbortSignal | undefined
  server.use(
    http.get(endpoint, async ({ request }) => {
      if (new URL(request.url).searchParams.get('q') === 'avant') {
        old = request.signal
        await pending
        return HttpResponse.json({ items: [{ title: 'Ancien résultat' }] })
      }
      return HttpResponse.json({ items: [{ title: 'Nouveau résultat' }] })
    }),
  )
  mount('?q=avant')
  try {
    await vi.waitFor(() => expect(old).toBeDefined())
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'après' } })
    expect(await screen.findByText('Nouveau résultat', {}, { timeout: 5000 })).toBeVisible()
    expect(old?.aborted).toBe(true)
  } finally {
    finish()
  }
  await act(async () => {
    await pending
  })
  expect(screen.queryByText('Ancien résultat')).toBeNull()
})

test.each([
  ['Statut', 'status', 'CLOSED', 'priority', 'HIGH'],
  ['Priorité', 'priority', 'CRITICAL', 'status', 'RESOLVED'],
])(
  'combine %s avec les autres critères et revient à la première page',
  async (label, key, value, other, initial) => {
    const user = userEvent.setup()
    const requests: Record<string, string>[] = []
    server.use(
      http.get(endpoint, ({ request }) => {
        requests.push(Object.fromEntries(new URL(request.url).searchParams))
        return HttpResponse.json({ items: [] })
      }),
    )
    const base = {
      q: 'wifi',
      assignedTo: 'unassigned',
      sort: 'title,asc',
      size: '10',
      [other]: initial,
    }
    mount('?' + new URLSearchParams({ ...base, page: '3' }) + '#liste')
    await screen.findByText('Aucun ticket pour cette sélection.')
    const field = screen.getByRole('combobox', { name: label })
    expect(field).toHaveValue('')
    await user.selectOptions(field, value)
    await screen.findByText('Aucun ticket pour cette sélection.')
    expect(field).toHaveValue(value)
    expect(requests.at(-1)).toEqual({ ...base, [key]: value })
    const url = screen.getByTestId('url')
    expect(url.textContent).toBe('?' + new URLSearchParams({ ...base, [key]: value }) + '#liste')
    await user.selectOptions(field, '')
    await screen.findByText('Aucun ticket pour cette sélection.')
    expect(requests.at(-1)).toEqual(base)
    expect(url.textContent).toBe('?' + new URLSearchParams(base) + '#liste')
  },
)

test('conserve la saisie en attente et envoie les deux filtres avec la recherche', async () => {
  const requests: Record<string, string>[] = []
  server.use(
    http.get(endpoint, ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json({ items: [] })
    }),
  )
  mount('?status=OPEN&priority=LOW&page=5')
  await screen.findByText('Aucun ticket pour cette sélection.')
  const field = screen.getByRole('searchbox')
  const status = screen.getByRole('combobox', { name: 'Statut' })
  const priority = screen.getByRole('combobox', { name: 'Priorité' })
  expect(status).toHaveValue('OPEN')
  expect(priority).toHaveValue('LOW')
  fireEvent.change(field, { target: { value: 'Accès' } })
  fireEvent.change(status, { target: { value: 'IN_PROGRESS' } })
  fireEvent.change(priority, { target: { value: 'MEDIUM' } })
  expect(field).toHaveValue('Accès')
  await screen.findByText('Aucun ticket pour cette sélection.', {}, { timeout: 3000 })
  expect(requests).toEqual([
    { status: 'OPEN', priority: 'LOW', page: '5' },
    { q: 'Accès', status: 'IN_PROGRESS', priority: 'MEDIUM' },
  ])
})

test('annule la saisie en attente sur précédent et suivant même si q est identique', async () => {
  const requests: string[] = []
  server.use(
    http.get(endpoint, ({ request }) => {
      requests.push(new URL(request.url).search)
      return HttpResponse.json({ items: [] })
    }),
  )
  const original = '?q=wifi&page=4#liste'
  const filtered = '?q=wifi&status=OPEN#liste'
  mount(original)
  await screen.findByText('Aucun ticket pour cette sélection.')
  const status = screen.getByRole('combobox', { name: 'Statut' })
  await userEvent.setup().selectOptions(status, 'OPEN')
  await screen.findByText('Aucun ticket pour cette sélection.')
  const field = screen.getByRole('searchbox')
  const url = screen.getByTestId('url')
  expect(url.textContent).toBe(filtered)
  vi.useFakeTimers()
  try {
    for (const [direction, expected] of [
      ['Historique précédent', original],
      ['Historique suivant', filtered],
    ]) {
      fireEvent.change(field, { target: { value: 'brouillon' } })
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: direction }))
      })
      expect(url.textContent).toBe(expected)
      expect(field).toHaveValue('wifi')
      await act(async () => {
        await vi.advanceTimersByTimeAsync(350)
      })
      expect(url.textContent).toBe(expected)
    }
  } finally {
    vi.useRealTimers()
  }
  expect(requests).toEqual(['?q=wifi&page=4', '?q=wifi&status=OPEN'])
})

test('combine les affectations avec les filtres, sélectionne un homonyme sur la deuxième page et restaure la sélection', async () => {
  const user = userEvent.setup()
  const requests: Record<string, string>[] = []
  server.use(
    http.get(endpoint, ({ request }) => {
      requests.push(Object.fromEntries(new URL(request.url).searchParams))
      return HttpResponse.json({ items: [] })
    }),
  )
  const filters = { q: 'wifi', status: 'OPEN', priority: 'HIGH' }
  const id = crypto.randomUUID()
  server.use(
    http.get(env.apiBasePath + '/agents', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('page'))
      return HttpResponse.json({
        items: [{ id: page === 0 ? userId : id, name: 'Alex' }],
        page,
        totalPages: 2,
      })
    }),
  )
  mount('?q=wifi&status=OPEN&priority=HIGH&page=3#liste', 'AGENT')
  const ready = () => screen.findByText('Aucun ticket pour cette sélection.')
  await ready()
  const select = screen.getByRole('combobox', { name: 'Affectation' })
  expect(select).toHaveValue('')
  expect(requests[0]).toEqual({ ...filters, page: '3' })
  await user.selectOptions(select, 'Non affectés')
  await ready()
  expect(requests.at(-1)).toEqual({ ...filters, assignedTo: 'unassigned' })
  await user.selectOptions(select, 'Mes affectations')
  await ready()
  expect(requests.at(-1)).toEqual({ ...filters, assignedTo: userId })
  const label = 'Alex · ' + id.slice(0, 8)
  await screen.findByRole('option', { name: label })
  await user.selectOptions(select, label)
  await ready()
  expect(requests.at(-1)).toEqual({ ...filters, assignedTo: id })
  expect(screen.getByTestId('url').textContent).toBe(
    '?q=wifi&status=OPEN&priority=HIGH&assignedTo=' + id + '#liste',
  )
  await user.selectOptions(select, 'Tous les tickets')
  await ready()
  expect(requests.at(-1)).toEqual(filters)
  await user.click(screen.getByRole('button', { name: 'Historique précédent' }))
  expect(select).toHaveValue(id)
})

test.each(['ADMIN', 'CUSTOMER'] as const)(
  'ne propose pas Mes affectations à %s et écarte un UUID invalide',
  async (role) => {
    let search = ''
    server.use(
      http.get(endpoint, ({ request }) => {
        search = new URL(request.url).search
        return HttpResponse.json({ items: [] })
      }),
    )
    mount('?assignedTo=mine', role)
    await screen.findByText('Aucun ticket pour le moment.')
    expect(screen.queryByRole('option', { name: 'Mes affectations' })).toBeNull()
    expect(search).toBe('')
  },
)

test('transmet les six tris au serveur en conservant les critères et la taille', async () => {
  const user = userEvent.setup()
  const requests: Record<string, string>[] = []
  server.use(
    http.get(endpoint, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams)
      requests.push(params)
      return HttpResponse.json({
        items: [{ title: 'Résultat ' + (params.sort ?? 'initial') }],
        totalPages: 5,
      })
    }),
  )
  const filters = {
    q: 'VPN',
    status: 'OPEN',
    priority: 'HIGH',
    assignedTo: 'unassigned',
    size: '7',
  }
  mount('?' + new URLSearchParams({ ...filters, page: '2' }) + '#liste')
  await screen.findByText('Résultat initial', {}, { timeout: 5000 })
  const sort = screen.getByRole('combobox', { name: 'Trier par' })
  expect(sort).toHaveValue('createdAt,desc')
  expect(screen.getByRole('combobox', { name: 'Tickets par page' })).toHaveValue('7')
  for (const value of [
    'createdAt,asc',
    'updatedAt,desc',
    'updatedAt,asc',
    'title,asc',
    'title,desc',
    'createdAt,desc',
  ]) {
    await user.selectOptions(sort, value)
    expect(await screen.findByText('Résultat ' + value)).toBeVisible()
    expect(requests.at(-1)).toEqual({ ...filters, sort: value })
    expect(screen.getByText('Page 1 sur 5')).toBeVisible()
  }
})

test('parcourt les pages serveur au clavier et revient au début après changement de taille', async () => {
  const user = userEvent.setup()
  const requests: Record<string, string>[] = []
  server.use(
    http.get(endpoint, ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams)
      requests.push(params)
      const page = Number(params.page ?? 0)
      return HttpResponse.json({ items: [{ title: 'Ticket ' + page }], totalElements: 21 })
    }),
  )
  mount('?status=OPEN&sort=title%2Cdesc#liste')
  await screen.findByText('Page 1 sur 2')
  expect(screen.getByRole('button', { name: 'Précédent' })).toBeDisabled()
  const next = screen.getByRole('button', { name: 'Suivant' })
  next.focus()
  await user.keyboard('{Enter}')
  expect(await screen.findByText('Ticket 1')).toBeVisible()
  expect(screen.getByRole('region', { name: 'Résultats des tickets' })).toHaveFocus()
  expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled()
  expect(screen.getByTestId('url').textContent).toBe('?status=OPEN&sort=title%2Cdesc&page=1#liste')
  expect(requests.at(-1)).toEqual({ status: 'OPEN', sort: 'title,desc', page: '1' })
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  await screen.findByText('Ticket 0')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await screen.findByText('Ticket 1')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Tickets par page' }), '50')
  expect(await screen.findByText('Page 1 sur 1')).toBeVisible()
  expect(requests.at(-1)).toEqual({ status: 'OPEN', sort: 'title,desc', size: '50' })
  expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled()
})

test('désactive Suivant sur une page vide même si le total annonce une suite', async () => {
  server.use(http.get(endpoint, () => HttpResponse.json({ items: [], totalPages: 2 })))
  mount()
  await screen.findByText('Aucun ticket pour le moment.')
  expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled()
})

test.each([
  [
    'q=+VPN+&secret=x&status=OPEN&status=CLOSED&priority=HIGH&assignedTo=bad&sort=title,invalid&page=-1&size=101',
    'q=VPN&priority=HIGH',
  ],
  [
    'q=a&q=b&status=OPEN&priority=LOW&priority=LOW&assignedTo=unassigned&assignedTo=unassigned&sort=title,asc&sort=title,desc&page=1&page=2&size=2&size=2',
    'status=OPEN',
  ],
  [
    'q=' +
      'a'.repeat(101) +
      '&status=test&priority=invalid&assignedTo=mine&sort=constructor&page=2147483648&size=0&toString=x',
    '',
  ],
])('nettoie le lien et la première requête pour %s', async (raw, expected) => {
  const requests: string[] = []
  const id = crypto.randomUUID()
  server.use(
    http.get(endpoint, ({ request }) => {
      requests.push(new URL(request.url).search)
      return HttpResponse.json({ items: [{ id, title: 'Exemple' }] })
    }),
  )
  mount('?' + raw + '#liste')
  const suffix = expected ? '?' + expected : ''
  const link = await screen.findByRole('link', { name: /Exemple/ }, { timeout: 5000 })
  expect(requests).toEqual([suffix])
  expect(screen.getByTestId('url').textContent).toBe(suffix + '#liste')
  expect(link).toHaveAttribute('href', '/tickets/' + id + suffix + '#liste')
})

test('restaure tous les contrôles et abandonne les brouillons lors des déplacements dans l’historique', async () => {
  const user = userEvent.setup()
  const id = crypto.randomUUID()
  const original =
    '?q=wifi&status=OPEN&priority=HIGH&assignedTo=' + id + '&sort=title%2Casc&size=7&page=2#liste'
  server.use(
    http.get(endpoint, () => HttpResponse.json({ items: [{ title: 'Résultat' }], totalPages: 5 })),
  )
  mount(original)
  await screen.findByText('Page 3 sur 5')
  const combo = (name: string) => screen.getByRole('combobox', { name })
  const search = screen.getByRole('searchbox')
  const history = (direction: string) =>
    user.click(screen.getByRole('button', { name: 'Historique ' + direction }))
  await user.selectOptions(combo('Statut'), 'CLOSED')
  await history('précédent')
  expect(combo('Affectation')).toHaveValue(id)
  expect(screen.getByTestId('url').textContent).toBe(original)
  await history('suivant')
  expect(combo('Statut')).toHaveValue('CLOSED')
  await user.selectOptions(combo('Priorité'), 'LOW')
  await user.selectOptions(combo('Affectation'), 'unassigned')
  await user.selectOptions(combo('Trier par'), 'updatedAt,desc')
  await user.selectOptions(combo('Tickets par page'), '50')
  fireEvent.change(search, { target: { value: 'VPN' } })
  await screen.findByText('Page 1 sur 5', {}, { timeout: 3000 })
  const latest = screen.getByTestId('url').textContent
  expect(latest).toContain('q=VPN')
  for (let i = 0; i < 6; i++) await history('précédent')
  expect(search).toHaveValue('wifi')
  expect(combo('Statut')).toHaveValue('OPEN')
  expect(combo('Priorité')).toHaveValue('HIGH')
  expect(combo('Affectation')).toHaveValue(id)
  expect(combo('Trier par')).toHaveValue('title,asc')
  expect(combo('Tickets par page')).toHaveValue('7')
  expect(screen.getByText('Page 3 sur 5')).toBeVisible()
  for (let i = 0; i < 6; i++) await history('suivant')
  expect(screen.getByTestId('url').textContent).toBe(latest)
  expect(search).toHaveValue('VPN')
  expect(combo('Statut')).toHaveValue('CLOSED')
  expect(combo('Priorité')).toHaveValue('LOW')
  expect(combo('Affectation')).toHaveValue('unassigned')
  expect(combo('Trier par')).toHaveValue('updatedAt,desc')
  expect(combo('Tickets par page')).toHaveValue('50')
  expect(screen.getByText('Page 1 sur 5')).toBeVisible()
}, 15000)

test('le client peut filtrer les tickets non affectés sans consulter le répertoire', async () => {
  const directory = vi.fn()
  server.use(
    http.get(env.apiBasePath + '/agents', directory),
    http.get(endpoint, () => HttpResponse.json({ items: [] })),
  )
  mount('', 'CUSTOMER')
  await screen.findByText('Aucun ticket pour le moment.')
  await userEvent.setup().selectOptions(screen.getByLabelText('Affectation'), 'Non affectés')
  await screen.findByText('Aucun ticket pour cette sélection.')
  expect(directory).not.toHaveBeenCalled()
})
