import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import { CurrentUser } from '@/features/auth/SessionProvider'
import type { Profile } from '@/features/auth/session'
import { AppLayout } from './AppLayout'

afterEach(() => vi.unstubAllGlobals())

function setup(role: Profile['role'] | null = 'CUSTOMER') {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[role ? '/tickets' : '/login']}>
      <CurrentUser.Provider
        value={
          role
            ? {
                id: crypto.randomUUID(),
                role,
                name: 'Camille',
                email: 'camille@example.org',
              }
            : null
        }
      >
        <AppLayout>
          <h1>Contenu</h1>
        </AppLayout>
      </CurrentUser.Provider>
    </MemoryRouter>,
  )
  return user
}

test('le premier lien au clavier place le focus sur le contenu', async () => {
  const user = setup()
  await user.tab()
  expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('main')).toHaveFocus()
})

test('Échap ferme le volet et rend le focus au bouton du menu', async () => {
  const user = setup()
  const menu = screen.getByRole('button', { name: 'Menu' })
  expect(menu).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('link', { name: 'Nouveau ticket' })).toHaveAttribute(
    'href',
    '/tickets/new',
  )
  await user.click(menu)
  expect(menu).toHaveAttribute('aria-expanded', 'true')
  expect(menu).toHaveAttribute('aria-controls', screen.getByRole('navigation').id)
  screen.getByRole('link', { name: 'Tickets' }).focus()
  await user.keyboard('{Escape}')
  expect(menu).toHaveAttribute('aria-expanded', 'false')
  expect(menu).toHaveFocus()
})

test('la navigation referme le volet et transfère le focus au contenu', async () => {
  const user = setup()
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  await user.click(screen.getByRole('link', { name: 'Mon profil' }))
  expect(screen.getByRole('link', { name: 'Mon profil' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('main')).toHaveFocus()
})

test('les visiteurs ne voient aucune action privée', () => {
  setup(null)
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Nouveau ticket' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Se déconnecter' })).not.toBeInTheDocument()
})

test.each([
  ['CUSTOMER', ['/tickets', '/profile']],
  ['AGENT', ['/tickets', '/profile', '/dashboard']],
  ['ADMIN', ['/tickets', '/profile', '/dashboard', '/admin/users']],
] as const)('limite la navigation au rôle %s', async (role, paths) => {
  const user = setup(role)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  const links = within(screen.getByRole('navigation')).getAllByRole('link')
  expect(links.map((link) => link.getAttribute('href'))).toEqual(paths)
  expect(screen.getByRole('link', { name: 'Nouveau ticket' })).toHaveAttribute(
    'href',
    '/tickets/new',
  )
})

test.each([
  ['AGENT', 'Tableau de bord'],
  ['ADMIN', 'Utilisateurs'],
] as const)('active le lien de %s au clavier', async (role, label) => {
  const user = setup(role)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  screen.getByRole('link', { name: label }).focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('main')).toHaveFocus()
})
