import { createRef } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { FormField } from './form-field'

test('associe aide, erreur et description externe sans perdre la saisie', async () => {
  const user = userEvent.setup()
  const field = (error?: string) => (
    <>
      <span id="limit">150 caractères</span>
      <FormField label="Titre" hint="Résumez le problème" error={error} aria-describedby="limit" />
    </>
  )
  const { rerender } = render(field())
  const input = screen.getByRole('textbox', { name: 'Titre' })
  await user.type(input, 'Bug')
  rerender(field('Précisez le titre'))
  expect(input).toBeInvalid()
  expect(screen.getByRole('alert')).toHaveTextContent('Précisez le titre')
  expect(input).toHaveAccessibleDescription('150 caractères Résumez le problème Précisez le titre')
  rerender(field())
  expect(input).toBeValid()
  expect(input).toHaveValue('Bug')
  expect(input).toHaveAccessibleDescription('150 caractères Résumez le problème')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('génère des identifiants distincts et transmet la référence native', async () => {
  const user = userEvent.setup()
  const ref = createRef<HTMLTextAreaElement>()
  render(
    <>
      <FormField label="Adresse" type="email" required />
      <FormField label="Description" as="textarea" ref={ref} hint="Donnez les étapes" />
    </>,
  )
  const email = screen.getByRole('textbox', { name: 'Adresse' })
  expect(email).toBeRequired()
  expect(email).toHaveAttribute('type', 'email')
  expect(email.id).not.toBe(ref.current?.id)
  await user.click(screen.getByText('Description'))
  expect(ref.current).toHaveFocus()
  await user.keyboard('Un{Enter}Deux')
  expect(ref.current).toHaveValue('Un\nDeux')
  expect(ref.current).toHaveAccessibleDescription('Donnez les étapes')
  expect(email).not.toHaveAttribute('aria-describedby')
})

test('ignore les champs désactivés au clavier et dans les données du formulaire', async () => {
  const user = userEvent.setup()
  render(
    <form aria-label="Ticket">
      <FormField name="titre" label="Titre" disabled defaultValue="Test" />
      <FormField as="textarea" name="texte" label="Texte" disabled />
      <FormField as="select" name="statut" label="Statut" disabled>
        <option>Ouvert</option>
      </FormField>
      <FormField as="select" name="priority" label="Priorité" id="priority" error="Choix invalide">
        <option value="LOW">Basse</option>
        <option value="HIGH">Haute</option>
      </FormField>
    </form>,
  )
  const priority = screen.getByRole('combobox', { name: 'Priorité' })
  await user.tab()
  expect(priority).toHaveFocus()
  expect(priority.id).toBe('priority')
  expect(priority).toBeInvalid()
  expect(priority).toHaveAccessibleDescription('Choix invalide')
  await user.selectOptions(priority, 'HIGH')
  const form = screen.getByRole<HTMLFormElement>('form')
  expect(Object.fromEntries(new FormData(form))).toEqual({ priority: 'HIGH' })
})
