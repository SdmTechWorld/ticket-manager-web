import { uuid } from '@/lib/uuid'
import { Navigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import type { Profile } from '@/features/auth/session'
import { canManageTickets } from './ticketActions'
import { useAgents } from './useAgents'

type Props = {
  assignedTo?: string
  userId: string
  role: Profile['role']
  onChange: (value: string) => void
}

export function AssignmentFilter({ assignedTo = '', userId, role, onChange }: Props) {
  const { agents, hint, forbidden, retry } = useAgents(userId, canManageTickets(role))
  if (forbidden) return <Navigate replace to="/403" />
  const self = role === 'AGENT' ? userId.toLowerCase() : undefined
  const value = assignedTo.toLowerCase()
  const missing = uuid.test(value) && value !== self && !agents.some((agent) => agent.id === value)
  return (
    <div className="grid min-w-0 gap-2">
      <FormField
        as="select"
        name="assignedTo"
        label="Affectation"
        value={value}
        hint={hint}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Tous les tickets</option>
        <option value="unassigned">Non affectés</option>
        {self && <option value={self}>Mes affectations</option>}
        {missing && <option value={value}>Agent du lien · {value.slice(0, 8)}</option>}
        {agents
          .filter((agent) => agent.id !== self)
          .map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.label}
            </option>
          ))}
      </FormField>
      {retry && (
        <Button type="button" variant="outline" onClick={() => void retry()}>
          Recharger les agents
        </Button>
      )}
    </div>
  )
}
