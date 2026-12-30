import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'

export const agentUuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i

type Props = {
  assignedTo?: string
  self?: string
  onChange: (value: string) => void
}

export function AssignmentFilter({ assignedTo = '', self, onChange }: Props) {
  const mine = self && assignedTo.toLowerCase() === self.toLowerCase()
  const applied = mine ? 'mine' : agentUuid.test(assignedTo) ? 'agent' : assignedTo
  const [edit, setEdit] = useState<{ source: string; draft: string; invalid: boolean } | null>(null)
  if (edit && edit.source !== assignedTo) setEdit(null)
  const draft = edit?.draft ?? (applied === 'agent' ? assignedTo : '')
  const value = draft.trim().toLowerCase()
  const custom = edit !== null || applied === 'agent'
  const activeLabel = mine
    ? 'Mes affectations'
    : assignedTo === 'unassigned'
      ? 'Non affectés'
      : assignedTo

  return (
    <>
      <FormField
        as="select"
        name="assignedTo"
        label="Affectation"
        value={custom ? 'agent' : applied}
        onChange={(event) => {
          const choice = event.target.value
          setEdit(choice === 'agent' ? { source: assignedTo, draft: '', invalid: false } : null)
          if (choice !== 'agent' && choice !== applied)
            onChange(choice === 'mine' && self ? self : choice)
        }}
      >
        <option value="">Tous les tickets</option>
        <option value="unassigned">Non affectés</option>
        {self && <option value="mine">Mes affectations</option>}
        <option value="agent">Agent par UUID</option>
      </FormField>
      {custom && (
        <form
          className="col-span-full flex flex-wrap items-start gap-3"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (!agentUuid.test(value)) return setEdit({ source: assignedTo, draft, invalid: true })
            setEdit(null)
            if (value !== assignedTo.toLowerCase()) onChange(value)
          }}
        >
          <FormField
            label="UUID de l’agent"
            wrapperClassName="flex-1 basis-80 max-w-lg"
            autoComplete="off"
            required
            value={draft}
            onChange={(event) => {
              setEdit({ source: assignedTo, draft: event.target.value, invalid: false })
            }}
            hint={
              assignedTo && value !== assignedTo.toLowerCase()
                ? 'Filtre actif • ' + activeLabel
                : undefined
            }
            error={edit?.invalid ? 'Saisissez un UUID valide.' : undefined}
          />
          <Button type="submit" className="sm:mt-7">
            Appliquer
          </Button>
        </form>
      )}
    </>
  )
}
