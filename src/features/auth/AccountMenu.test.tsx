import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { expect, test } from 'vitest'
import AccountMenu from './AccountMenu'
import { CurrentUser } from './SessionProvider'

function setup() {
  const router = createMemoryRouter([{ path: '*', element: <AccountMenu /> }], {
    initialEntries: ['/tickets'],
  })
  render(
    <CurrentUser.Provider
      value={{
        id: crypto.randomUUID(),
        name: 'Camille Martin',
        email: 'camille@example.org',
        role: 'CUSTOMER',
      }}
    >
      <RouterProvider router={router} />
    </CurrentUser.Provider>,
  )
  return {
    router,
    user: userEvent.setup(),
    trigger: screen.getByRole('button', { name: 'Menu du compte de Camille Martin' }),
  }
}

test('ouvre le profil au clavier et ferme le menu', async () => {
  const { router, user, trigger } = setup()
  await user.tab()
  expect(trigger).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(screen.getByText('camille@example.org')).toBeVisible()
  expect(screen.getByRole('menuitem', { name: 'Mon profil' })).toHaveFocus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(router.state.location.pathname).toBe('/profile'))
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
})

test('Échap rend le focus au compte sans navigation', async () => {
  const { router, user, trigger } = setup()
  await user.tab()
  await user.keyboard('{Enter}{Escape}')
  await waitFor(() => expect(trigger).toHaveFocus())
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/tickets')
})

test('ferme le menu lors d’une navigation externe au menu', async () => {
  const { router, user, trigger } = setup()
  await user.click(trigger)
  expect(screen.getByRole('menu')).toBeVisible()
  await act(() => router.navigate('/tickets/new'))
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false')
})
