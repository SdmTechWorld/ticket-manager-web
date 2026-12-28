import { ArrowLeft, ChevronRight } from 'lucide-react'
import { Link, useMatch, useParams } from 'react-router-dom'
import { useTicketLocation } from './ticketLocation'

export function Breadcrumbs({ title }: { title: string }) {
  const ticketLocation = useTicketLocation()
  const { id } = useParams()
  const editing = useMatch('/tickets/:id/edit')
  const creating = useMatch('/tickets/new')
  const child = Boolean(id || creating)
  const list = ticketLocation('/tickets')
  const detail = editing && id ? ticketLocation('/tickets/' + id) : null

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
      <nav aria-label="Fil d’Ariane">
        <ol className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
          <li>
            <Link className="inline-flex min-h-11 items-center hover:underline" to="/">
              Accueil
            </Link>
          </li>
          {child && (
            <li className="flex items-center gap-2">
              <ChevronRight size={14} aria-hidden />
              <Link className="inline-flex min-h-11 items-center hover:underline" to={list}>
                Tickets
              </Link>
            </li>
          )}
          {detail && (
            <li className="flex items-center gap-2">
              <ChevronRight size={14} aria-hidden />
              <Link className="inline-flex min-h-11 items-center hover:underline" to={detail}>
                Détail du ticket
              </Link>
            </li>
          )}
          <li className="flex items-center gap-2">
            <ChevronRight size={14} aria-hidden />
            <span aria-current="page" className="font-semibold text-foreground">
              {title}
            </span>
          </li>
        </ol>
      </nav>
      {child && (
        <Link
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-secondary-foreground hover:underline"
          to={detail ?? list}
        >
          <ArrowLeft size={16} aria-hidden />
          {detail ? 'Retour au ticket' : 'Retour aux tickets'}
        </Link>
      )}
    </div>
  )
}
