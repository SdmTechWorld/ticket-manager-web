import { useRef } from 'react'
import type { CommentComposer } from './useCommentComposer'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { useQuery } from '@tanstack/react-query'
import { MessageSquare } from 'lucide-react'
import { api } from '@/api/client'
import type { CommentPage } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Card } from '@/components/ui/card'
import { Feedback } from '@/components/ui/feedback'

const localDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

const size = 20

async function loadComments(ticketId: string, page: number, signal: AbortSignal) {
  const { data } = await api.get<CommentPage>('/tickets/' + ticketId + '/comments', {
    params: { page, size },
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
  const pages = data.totalPages ?? Math.ceil((data.totalElements ?? items.length) / size)
  if (!Number.isSafeInteger(pages) || pages < 0) throw new Error('Pagination invalide')
  return { items, page, pages }
}

// Le POST ne contient pas le nombre de pages. Relire le serveur après le 201.
async function loadLastPage(ticketId: string, signal: AbortSignal) {
  const first = await loadComments(ticketId, 0, signal)
  return first.pages > 1 ? loadComments(ticketId, first.pages - 1, signal) : first
}

type ThreadProps = {
  ticketId: string
  userId: string
  composer: CommentComposer
}

export function CommentThread(props: ThreadProps) {
  if (props.composer.unavailable)
    return (
      <Card aria-label="Fil de discussion" className="p-5 sm:p-7">
        <p role="alert">Cette discussion est indisponible.</p>
      </Card>
    )
  return <VisibleThread {...props} />
}

function VisibleThread({ ticketId, userId, composer }: ThreadProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  function navigate(page: number) {
    composer.setPage(page)
    heading.current?.focus()
  }
  const page = composer.page
  const query = useQuery({
    queryKey:
      page === 'last' ? composer.lastPageKey : queryKeys(userId).comments(ticketId, { page, size }),
    queryFn: async ({ signal }) => {
      try {
        return await (page === 'last'
          ? loadLastPage(ticketId, signal)
          : loadComments(ticketId, page, signal))
      } catch (cause) {
        if (!signal.aborted) void composer.handleError(cause)
        throw cause
      }
    },
    staleTime: 0,
    gcTime: 0,
  })
  return (
    <Card aria-label="Fil de discussion" className="grid gap-4 p-5 sm:p-7">
      <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold">
        <MessageSquare aria-hidden size={20} />
        Fil de discussion
      </h2>
      {query.isPaused ? (
        <p role="status">Chargement suspendu. En attente de connexion…</p>
      ) : query.isPending || query.isFetching ? (
        <p role="status" className="text-sm text-muted-foreground">
          Chargement des commentaires…
        </p>
      ) : query.isError ? (
        <Feedback
          state="error"
          message="Impossible de charger les commentaires."
          onRetry={() => void query.refetch()}
        />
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
          {query.data.pages > 1 && (
            <nav
              aria-label="Pages des commentaires"
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <Button
                variant="secondary"
                disabled={query.data.page === 0}
                onClick={() => navigate(query.data.page - 1)}
              >
                Précédente
              </Button>
              <span
                role="status"
                className="text-sm max-sm:order-first max-sm:w-full max-sm:text-center"
              >
                Page {query.data.page + 1} sur {query.data.pages}
              </span>
              <Button
                variant="secondary"
                disabled={query.data.page + 1 >= query.data.pages}
                onClick={() => navigate(query.data.page + 1)}
              >
                Suivante
              </Button>
            </nav>
          )}
        </>
      )}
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
          <span
            role="status"
            className="text-sm max-sm:order-first max-sm:w-full max-sm:text-center"
          >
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
    </Card>
  )
}
