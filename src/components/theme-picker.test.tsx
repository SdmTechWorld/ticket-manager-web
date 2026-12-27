import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { ThemePicker } from './theme-picker'

const root = document.documentElement

function setup() {
  const system = Object.assign(new EventTarget(), { matches: true })
  vi.stubGlobal('matchMedia', () => system)
  const user = userEvent.setup()
  const view = render(<ThemePicker />)
  const picker = screen.getByRole('combobox', { name: 'Thème' })
  return { system, user, picker, view }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  delete root.dataset.theme
  root.classList.remove('dark')
})

test('suit le système par défaut et arrête l’écoute au démontage', () => {
  const { system, picker, view } = setup()
  expect(picker).toHaveValue('system')
  expect(root).toHaveClass('dark')
  system.matches = false
  system.dispatchEvent(new Event('change'))
  expect(root).not.toHaveClass('dark')
  view.unmount()
  system.matches = true
  system.dispatchEvent(new Event('change'))
  expect(root).not.toHaveClass('dark')
})

test('conserve le choix explicite et permet de revenir au système', async () => {
  const { user, picker, system } = setup()
  await user.selectOptions(picker, 'light')
  expect(localStorage.getItem('ticket-manager.theme')).toBe('light')
  expect(root).not.toHaveClass('dark')
  await user.selectOptions(picker, 'dark')
  system.matches = false
  system.dispatchEvent(new Event('change'))
  expect(root).toHaveClass('dark')
  expect(localStorage.getItem('ticket-manager.theme')).toBe('dark')
  await user.selectOptions(picker, 'system')
  expect(localStorage.getItem('ticket-manager.theme')).toBeNull()
  expect(root).not.toHaveClass('dark')
})

test('un stockage indisponible ne bloque pas le changement de thème', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Stockage bloqué')
  })
  const { user, picker } = setup()
  await user.selectOptions(picker, 'light')
  expect(root).not.toHaveClass('dark')
  expect(picker).toHaveValue('light')
})
