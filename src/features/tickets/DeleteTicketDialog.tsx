import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import { useTicketLocation } from '@/app/ticketLocation'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { refreshProfile } from '@/features/auth/session'

export default function DeleteTicketDialog({
  id,
  title,
  userId,
}: {
  id: string
  title: string
  userId: string
}) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const location = useTicketLocation()
  const client = useQueryClient()
  const keys = queryKeys(userId)
  const ticket = keys.ticket(id)
  const mutationKey = [...ticket, 'delete']
  const pending = useIsMutating({ mutationKey }) > 0
  const { mutate, error, reset } = useMutation({
    mutationKey,
    retry: false,
    networkMode: 'always',
    mutationFn: async () => {
      const response = await api.delete('/tickets/' + id, { timeout: 15_000 })
      if (response.status !== 204) throw new Error('Suppression non confirmée')
    },
    onSuccess() {
      client.removeQueries({ queryKey: ticket })
      for (const queryKey of [keys.ticketLists, keys.dashboard]) {
        client.removeQueries({ queryKey, type: 'inactive' })
        void client.invalidateQueries({ queryKey })
      }
    },
    onError(cause) {
      const status = normalizeApiError(cause)?.status
      if (status === 403 || status === 404) {
        client.removeQueries({ queryKey: ticket })
        client.removeQueries({
          queryKey: keys.root,
          predicate: (query) => query.getObserversCount() === 0,
        })
        if (status === 403) void refreshProfile(client, userId)
      }
    },
  })
  function confirm() {
    if (client.isMutating({ mutationKey })) return
    mutate(undefined, {
      onSuccess: () => void navigate(location('/tickets'), { replace: true }),
      onError(cause) {
        const status = normalizeApiError(cause)?.status
        if (status === 403 || status === 404) void navigate('/' + status, { replace: true })
      },
    })
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          reset()
          setOpen(next)
        }
      }}
      closeDisabled={pending}
      trigger={
        <Button type="button" variant="outline" className="text-destructive">
          Supprimer le ticket
        </Button>
      }
      title="Supprimer ce ticket ?"
      description="Le ticket et tous ses commentaires seront supprimés définitivement."
    >
      <p className="font-semibold wrap-anywhere">{title}</p>
      <code className="text-xs text-muted-foreground wrap-anywhere">#{id}</code>
      {error && (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {normalizeApiError(error)?.message ?? 'Suppression non confirmée.'}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button type="button" variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
          Annuler
        </Button>
        <Button type="button" variant="destructive" disabled={pending} onClick={confirm}>
          {pending ? 'Suppression en cours…' : 'Supprimer définitivement'}
        </Button>
      </div>
    </Dialog>
  )
}
