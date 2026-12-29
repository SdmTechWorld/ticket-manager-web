import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { priorities, isPriority, type Priority } from './priorities'
import type { useTicketPriority } from './useTicketPriority'

export function PriorityForm({
  current,
  change,
}: {
  current?: Priority
  change: ReturnType<typeof useTicketPriority>
}) {
  const selected = change.draft ?? (isPriority(current) ? current : '')
  const disabled = change.pending || !selected || selected === current
  return (
    <form
      aria-label="Modifier la priorité"
      className="grid gap-3 px-5 py-4 sm:px-7"
      onSubmit={(event) => {
        event.preventDefault()
        if (!disabled && selected) change.submit(selected)
      }}
    >
      <div className="flex flex-wrap items-end gap-3">
        <FormField
          as="select"
          label="Nouvelle priorité"
          wrapperClassName="w-full sm:w-56"
          disabled={change.pending}
          value={selected}
          onChange={(event) => change.select(event.target.value)}
        >
          {!selected && (
            <option disabled value="">
              Choisir une priorité
            </option>
          )}
          {Object.entries(priorities).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FormField>
        <Button type="submit" disabled={disabled}>
          {change.saving ? 'Enregistrement…' : 'Modifier la priorité'}
        </Button>
      </div>
      {change.error && (
        <p role="alert" className="text-sm text-destructive">
          {change.error}
        </p>
      )}
      {change.success && (
        <p role="status" className="text-sm">
          Priorité mise à jour.
        </p>
      )}
    </form>
  )
}
