import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import type { TicketAssignment } from './useTicketAssignment'

export function AssignmentForm({
  assignment,
  assignedTo,
  self,
}: {
  assignment: TicketAssignment
  assignedTo?: string | null
  self?: string
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
    clearErrors,
  } = useForm<{ agent: string }>({ defaultValues: { agent: assignment.initialAgent } })
  const { assign, pending, error, success, reset } = assignment
  const current = typeof assignedTo === 'string' ? assignedTo.toLowerCase() : null
  function change(target: string | null) {
    clearErrors()
    assign(target)
  }
  return (
    <form
      aria-label="Gérer l’affectation"
      className="grid gap-3 p-5 sm:p-7"
      noValidate
      onSubmit={handleSubmit(({ agent }) => change(agent.trim().toLowerCase()))}
    >
      <div>
        <FormField
          label="UUID de l’agent"
          wrapperClassName="max-w-lg"
          placeholder="Identifiant de l’agent"
          autoComplete="off"
          readOnly={pending}
          error={errors.agent?.message}
          {...register('agent', {
            onChange: () => reset(),
            validate: (value) => {
              const id = value.trim().toLowerCase()
              if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/.test(id))
                return 'Saisissez un UUID valide.'
              return id !== current || 'Ce ticket est déjà affecté à cet agent.'
            },
          })}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          Affecter
        </Button>
        {self && current !== self.toLowerCase() && (
          <Button type="button" variant="secondary" disabled={pending} onClick={() => change(self)}>
            M’affecter
          </Button>
        )}
        {current && (
          <Button type="button" variant="outline" disabled={pending} onClick={() => change(null)}>
            Retirer l’agent
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {(pending || success) && (
        <p role="status" className="text-sm">
          {pending ? 'Mise à jour…' : 'Affectation mise à jour.'}
        </p>
      )}
    </form>
  )
}
