import type { CommentComposer } from './useCommentComposer'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { useQuery } from '@tanstack/react-query'
import { MessageSquare } from 'lucide-react'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { CommentPage } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Card } from '@/components/ui/card'
import { Feedback } from '@/components/ui/feedback'

const localDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

const params = { page: 0, size: 20 }

async function loadComments(ticketId: string, signal: AbortSignal) {
  const { data } = await api.get<CommentPage>('/tickets/' + ticketId + '/comments', {
    params,
    signal,
  })
  if (!Array.isArray(data?.items)) throw new Error('Fil de discussion invalide')
  // Garder l’ordre du serveur, y compris les fractions de seconde et les égalités départagées par UUID.
  const items = data.items.map((comment) => {
    if (
      typeof comment?.content !== 'string' ||
      !comment.content.trim() ||
      (comment.ticketId !== undefined &&
        (typeof comment.ticketId !== 'string' ||
          comment.ticketId.toLowerCase() !== ticketId.toLowerCase()))
    )
      throw new Error('Commentaire invalide')
    const { id, content, authorId, createdAt } = comment
    return {
      id: typeof id === 'string' ? id : undefined,
      content,
      authorId: typeof authorId === 'string' ? authorId.trim() : undefined,
      createdAt:
        typeof createdAt === 'string' && Number.isFinite(Date.parse(createdAt))
          ? createdAt
          : undefined,
    }
  })
  return { items, total: data.totalElements }
}

export function CommentThread({
  ticketId,
  userId,
  composer,
}: {
  ticketId: string
  userId: string
  composer: CommentComposer
}) {
  const query = useQuery({
    queryKey: queryKeys(userId).comments(ticketId, params),
    queryFn: ({ signal }) => loadComments(ticketId, signal),
    staleTime: 0,
    gcTime: 0,
  })
  const status = query.isError ? normalizeApiError(query.error)?.status : undefined
  const hidden = status === 403 || status === 404
  return (
    <Card aria-label="Fil de discussion" className="grid gap-4 p-5 sm:p-7">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <MessageSquare aria-hidden size={20} />
        Fil de discussion
      </h2>
      {query.isPending || query.isFetching ? (
        <p role="status" className="text-sm text-muted-foreground">
          Chargement des commentaires…
        </p>
      ) : query.isError ? (
        hidden ? (
          <p role="alert">Cette discussion est indisponible.</p>
        ) : (
          <Feedback
            state="error"
            message="Impossible de charger les commentaires."
            onRetry={() => void query.refetch()}
          />
        )
      ) : query.data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun commentaire pour le moment.</p>
      ) : (
        <>
          <ol className="grid gap-3">
            {query.data.items.map((item, index) => (
              <li
                key={item.id ?? index}
                className="grid gap-2 rounded-xl bg-accent px-4 py-3 wrap-anywhere"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                  <span className="font-semibold">
                    {!item.authorId ? (
                      'Auteur inconnu'
                    ) : item.authorId.toLowerCase() === userId.toLowerCase() ? (
                      'Vous'
                    ) : (
                      <code>{item.authorId}</code>
                    )}
                  </span>
                  <span className="text-muted-foreground">
                    {item.createdAt ? (
                      <time dateTime={item.createdAt}>
                        {localDate.format(new Date(item.createdAt))}
                      </time>
                    ) : (
                      'Date indisponible'
                    )}
                  </span>
                </div>
                <p className="leading-relaxed whitespace-pre-wrap">{item.content}</p>
              </li>
            ))}
          </ol>
          {typeof query.data.total === 'number' && query.data.total > query.data.items.length && (
            <p className="text-sm text-muted-foreground">
              {query.data.items.length} premiers commentaires sur {query.data.total}
            </p>
          )}
        </>
      )}
      {!hidden && (
        <form
          className="grid gap-3 border-t pt-4"
          onSubmit={(event) => {
            event.preventDefault()
            composer.send()
          }}
        >
          <FormField
            as="textarea"
            name="content"
            label="Votre commentaire"
            required
            value={composer.draft}
            readOnly={composer.pending}
            onChange={(event) => composer.change(event.target.value)}
            hint={composer.length + ' / 2 000 caractères'}
            error={
              composer.length > 2000
                ? 'Limitez votre commentaire à 2 000 caractères.'
                : composer.error
            }
          />
          <div className="flex flex-wrap items-center justify-end gap-3">
            <span role="status" className="text-sm">
              {composer.sent && 'Commentaire envoyé.'}
            </span>
            <Button
              type="submit"
              disabled={composer.pending || !composer.length || composer.length > 2000}
            >
              {composer.pending ? 'Envoi en cours…' : 'Envoyer le commentaire'}
            </Button>
          </div>
        </form>
      )}
    </Card>
  )
}
