import { useState } from 'react'
import type { RoleRequest, UserResponse } from '@/api/generated/types.gen'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { roles } from '@/features/auth/roles'

type Role = RoleRequest['role']
export type RoleChange = { id: string; role: Role }
type Props = {
  user: UserResponse
  userId: string
  pending: boolean
  submit: (change: RoleChange) => void
}

export function RoleDialog({ user, userId, pending, submit }: Props) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<Role>()
  const { id, role, email, name } = user
  if (
    typeof id !== 'string' ||
    !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id) ||
    typeof role !== 'string' ||
    !Object.hasOwn(roles, role)
  )
    return null
  const self = id.toLowerCase() === userId.toLowerCase()
  const account = typeof email === 'string' && email.trim() ? email : id
  const target = selected ?? role
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setSelected(undefined)
      }}
      trigger={
        <Button
          variant="secondary"
          size="sm"
          disabled={pending}
          aria-label={'Changer le rôle de ' + account}
        >
          Changer
        </Button>
      }
      title="Changer le rôle"
      description={
        self
          ? 'Vous modifiez votre propre compte. Vous perdrez l’accès à la gestion des utilisateurs.'
          : 'Vérifiez le compte et le nouveau rôle avant de confirmer.'
      }
    >
      <div className="grid gap-4">
        <div className="wrap-anywhere">
          {typeof name === 'string' && <p className="font-semibold">{name}</p>}
          <p>{account}</p>
          <p className="text-sm text-muted-foreground">Rôle actuel : {roles[role]}</p>
        </div>
        <FormField
          as="select"
          label="Nouveau rôle"
          value={target}
          onChange={(event) => setSelected(event.target.value as Role)}
        >
          {Object.entries(roles).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FormField>
        <Button
          disabled={pending || target === role}
          onClick={() => {
            setOpen(false)
            submit({ id, role: target })
          }}
        >
          Confirmer le changement
        </Button>
      </div>
    </Dialog>
  )
}
