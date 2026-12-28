import { normalizeApiError } from '@/api/errors'
import type { TicketDeletion } from './useTicketDeletion'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
export default function DeleteTicketDialog({
  id,
  title,
  deletion,
}: {
  id: string
  title: string
  deletion: TicketDeletion
}) {
  const { open, onOpenChange, pending, error, confirm } = deletion
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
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
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => onOpenChange(false)}
        >
          Annuler
        </Button>
        <Button type="button" variant="destructive" disabled={pending} onClick={confirm}>
          {pending ? 'Suppression en cours…' : 'Supprimer définitivement'}
        </Button>
      </div>
    </Dialog>
  )
}
