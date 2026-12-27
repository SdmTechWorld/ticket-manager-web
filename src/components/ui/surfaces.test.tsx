import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Badge } from './badge'
import { Card } from './card'
import { Table } from './table'
import { Dialog } from './dialog'
import { DropdownMenu, DropdownMenuItem } from './dropdown-menu'

test('la carte contient un tableau nommé et un état lisible sans couleur', () => {
  render(
    <Card aria-label="Suivi">
      <Table caption="Tickets">
        <tbody>
          <tr>
            <td>
              <Badge tone="warning">En attente</Badge>
            </td>
          </tr>
        </tbody>
      </Table>
    </Card>,
  )
  const card = screen.getByRole('region', { name: 'Suivi' })
  const table = within(card).getByRole('table', { name: 'Tickets' })
  expect(within(table).getByText('En attente')).toBeVisible()
})

test('le dialogue retient le focus puis Échap le rend au déclencheur', async () => {
  const user = userEvent.setup()
  render(
    <Dialog trigger={<button>Ouvrir</button>} title="Détails" description="Ticket actif">
      <button>Modifier</button>
    </Dialog>,
  )
  const trigger = screen.getByRole('button')
  await user.tab()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('dialog', { name: 'Détails' })).toHaveAccessibleDescription(
    'Ticket actif',
  )
  const close = screen.getByRole('button', { name: 'Fermer' })
  await waitFor(() => expect(close).toHaveFocus())
  await user.tab()
  expect(screen.getByText('Modifier')).toHaveFocus()
  await user.tab()
  expect(close).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() => expect(trigger).toHaveFocus())
})

test('le menu ignore les options désactivées et Échap annule la sélection', async () => {
  const user = userEvent.setup()
  const select = vi.fn()
  render(
    <DropdownMenu trigger={<button>Actions</button>}>
      <DropdownMenuItem>Lire</DropdownMenuItem>
      <DropdownMenuItem disabled>Supprimer</DropdownMenuItem>
      <DropdownMenuItem onSelect={select}>Modifier</DropdownMenuItem>
    </DropdownMenu>,
  )
  const trigger = screen.getByRole('button')
  await user.tab()
  await user.keyboard('{Enter}{ArrowDown}')
  await waitFor(() => expect(screen.getByText('Modifier')).toHaveFocus())
  await user.keyboard('{Escape}')
  expect(select).not.toHaveBeenCalled()
  await waitFor(() => expect(trigger).toHaveFocus())
  await user.keyboard('{Enter}{ArrowDown}{Enter}')
  expect(select).toHaveBeenCalledOnce()
  await waitFor(() => expect(trigger).toHaveFocus())
})
