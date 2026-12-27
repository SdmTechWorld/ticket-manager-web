import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Feedback } from './feedback'

test('un nouveau rendu identique ne répète pas la notification', async () => {
  const user = userEvent.setup()
  const dismiss = vi.fn()
  const { rerender } = render(<Feedback state="idle" />)
  const status = screen.getByRole('status')
  const notice = () => <Feedback state="notification" message="Enregistré" onDismiss={dismiss} />
  rerender(notice())
  expect(status).toHaveTextContent('Enregistré')
  const observer = new MutationObserver(() => {})
  observer.observe(status, { subtree: true, characterData: true, childList: true })
  rerender(notice())
  expect(observer.takeRecords()).toHaveLength(0)
  observer.disconnect()
  expect(screen.getAllByText('Enregistré')).toHaveLength(1)
  await user.tab()
  await user.keyboard('{Enter}')
  expect(dismiss).toHaveBeenCalledOnce()
  rerender(<Feedback state="idle" />)
  expect(status).toBeEmptyDOMElement()
})

test('les squelettes décoratifs disparaissent quand la liste est vide', () => {
  const { container, rerender } = render(
    <Feedback state="loading" message="Chargement des tickets" />,
  )
  expect(screen.getByRole('status')).toHaveTextContent('Chargement des tickets')
  expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(3)
  rerender(<Feedback state="empty" message="Aucun ticket" />)
  expect(screen.getByRole('status')).toHaveTextContent('Aucun ticket')
  expect(container.querySelector('[aria-hidden]')).toBeNull()
  expect(screen.queryByRole('button')).toBeNull()
})

test('une erreur propose une nouvelle tentative au clavier et disparaît à la reprise', async () => {
  const retry = vi.fn()
  const user = userEvent.setup()
  const { rerender } = render(
    <Feedback state="error" message="Connexion interrompue" onRetry={retry} />,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Connexion interrompue')
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Réessayer' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(retry).toHaveBeenCalledOnce()
  rerender(<Feedback state="loading" message="Chargement" />)
  expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  expect(screen.queryByRole('button')).toBeNull()
})
