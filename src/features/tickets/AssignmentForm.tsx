import { Navigate } from 'react-router-dom'
import { useAgents } from './useAgents'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import type { TicketAssignment } from './useTicketAssignment'

export function AssignmentForm({
  assignment,
  userId,
  assignedTo,
  self,
}: {
  assignment: TicketAssignment
  userId: string
  assignedTo?: string | null
  self?: string
}) {
  const { assign, pending, saving, error, success, reset } = assignment
  const current = typeof assignedTo === 'string' ? assignedTo.toLowerCase() : null
  const { agents, hint, forbidden, retry } = useAgents(userId)
  if (forbidden) return <Navigate replace to="/403" />
  const selected = agents.find((agent) => agent.id === assignment.agent)
  return (
    <form
      aria-label="Gérer l’affectation"
      className="grid gap-3 p-5 sm:p-7"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (selected && selected.id !== current) assign(selected.id)
      }}
    >
      <div>
        <FormField
          as="select"
          label="Agent à affecter"
          wrapperClassName="max-w-lg"
          disabled={pending || !agents.length}
          hint={hint}
          name="agent"
          value={selected?.id ?? ''}
          onChange={(event) => {
            reset()
            assignment.setAgent(event.target.value)
          }}
        >
          <option value="">Choisir un agent</option>
          {agents.map(({ id, label }) => (
            <option key={id} disabled={id === current} value={id}>
              {label}
            </option>
          ))}
        </FormField>
        {retry && (
          <Button type="button" variant="outline" onClick={() => void retry()}>
            Recharger les agents
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !selected || current === selected.id}>
          Affecter
        </Button>
        {self && current !== self.toLowerCase() && (
          <Button type="button" variant="secondary" disabled={pending} onClick={() => assign(self)}>
            M’affecter
          </Button>
        )}
        {current && (
          <Button type="button" variant="outline" disabled={pending} onClick={() => assign(null)}>
            Retirer l’agent
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {(saving || success) && (
        <p role="status" className="text-sm">
          {saving ? 'Mise à jour…' : 'Affectation mise à jour.'}
        </p>
      )}
    </form>
  )
}
