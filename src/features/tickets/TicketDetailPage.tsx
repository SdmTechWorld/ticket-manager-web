import type { CommentComposer } from '@/features/comments/useCommentComposer'
import { CommentThread } from '@/features/comments/CommentThread'
import type { TicketDeletion } from './useTicketDeletion'
import { lazy, Suspense, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTicketLocation } from '@/app/ticketLocation'
import { Button } from '@/components/ui/button'
import type { TicketResponse } from '@/api/generated/types.gen'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { Card } from '@/components/ui/card'
import { env } from '@/config/env'
import { TicketPriority, TicketStatus } from './TicketBadges'

const DeleteTicketDialog = lazy(() => import('./DeleteTicketDialog'))

const format = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'UTC',
})
function TicketDate({ value }: { value?: string }) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return 'Date indisponible'
  return <time dateTime={value}>{format.format(new Date(value))} UTC</time>
}

export function TicketDetailPage({
  ticket,
  userId,
  composer,
  canEdit,
  statusActions,
  priorityForm,
  assignment,
  deletion,
}: {
  canEdit: boolean
  statusActions?: ReactNode
  priorityForm?: ReactNode
  assignment?: ReactNode
  deletion?: TicketDeletion
  ticket: TicketResponse
  userId: string
  composer: CommentComposer
}) {
  const location = useTicketLocation()
  const title =
    typeof ticket.title === 'string' && ticket.title.trim() ? ticket.title : 'Détail du ticket'
  const description =
    typeof ticket.description === 'string' && ticket.description.trim()
      ? ticket.description
      : 'Description indisponible'
  function account(id?: string | null) {
    if (typeof id !== 'string' || !id.trim()) return 'Non renseigné'
    return id.toLowerCase() === userId.toLowerCase() ? (
      'Vous'
    ) : (
      <code className="text-sm">{id}</code>
    )
  }
  return (
    <>
      <title>{'Détail du ticket · ' + env.appName}</title>
      <Breadcrumbs title="Détail du ticket" />
      <article className="grid gap-6 wrap-anywhere">
        <div className="grid gap-2">
          <code className="text-sm text-muted-foreground">#{ticket.id}</code>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1>{title}</h1>
            <div className="flex flex-wrap gap-2">
              {canEdit && ticket.id && (
                <Button asChild variant="secondary">
                  <Link to={location('/tickets/' + ticket.id + '/edit')}>Modifier le ticket</Link>
                </Button>
              )}
              {deletion && ticket.id && (
                <Suspense fallback={null}>
                  <DeleteTicketDialog
                    key={ticket.id}
                    id={ticket.id}
                    title={title}
                    deletion={deletion}
                  />
                </Suspense>
              )}
            </div>
          </div>
        </div>
        <Card className="divide-y divide-border">
          <dl className="grid grid-cols-2 gap-5 p-5 sm:grid-cols-[auto_auto_1fr] sm:gap-10 sm:p-7 [&_dt]:mb-2 [&_dt]:text-sm [&_dt]:text-muted-foreground">
            <div>
              <dt>Statut</dt>
              <dd>
                <TicketStatus status={ticket.status} />
              </dd>
            </div>
            <div>
              <dt>Priorité</dt>
              <dd>
                <TicketPriority priority={ticket.priority} />
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt>Affectation</dt>
              <dd>{ticket.assignedTo === null ? 'Non affecté' : account(ticket.assignedTo)}</dd>
            </div>
          </dl>
          {statusActions}
          {priorityForm}
          {assignment}
          <div className="p-5 sm:p-7">
            <h2 className="mb-3 text-lg font-semibold">Description</h2>
            <p className="leading-relaxed whitespace-pre-wrap">{description}</p>
          </div>
          <dl className="grid gap-5 p-5 text-sm sm:grid-cols-3 sm:p-7 [&_dt]:mb-1 [&_dt]:text-muted-foreground">
            <div>
              <dt>Créé par</dt>
              <dd>{account(ticket.createdBy)}</dd>
            </div>
            <div>
              <dt>Créé le</dt>
              <dd>
                <TicketDate value={ticket.createdAt} />
              </dd>
            </div>
            <div>
              <dt>Mis à jour le</dt>
              <dd>
                <TicketDate value={ticket.updatedAt} />
              </dd>
            </div>
          </dl>
        </Card>
        {ticket.id && <CommentThread composer={composer} ticketId={ticket.id} userId={userId} />}
      </article>
    </>
  )
}
