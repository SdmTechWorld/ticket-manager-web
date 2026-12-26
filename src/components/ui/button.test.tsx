import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Button } from './button'

test('le clavier active le bouton disponible et ignore le bouton désactivé', async () => {
  const user = userEvent.setup()
  const select = vi.fn()
  render(
    <>
      <Button disabled onClick={select}>
        Précédent
      </Button>
      <Button onClick={select}>Suivant</Button>
    </>,
  )

  await user.tab()
  expect(screen.getByRole('button', { name: 'Suivant' })).toHaveFocus()
  await user.keyboard('{Enter}')
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  expect(select).toHaveBeenCalledTimes(1)
})
