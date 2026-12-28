import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router-dom'
import type { TicketResponse } from '@/api/generated/types.gen'
import { useTicketLocation } from '@/app/ticketLocation'
import { Badge } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import './tickets.css'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' })
const statuses = { OPEN: 'Ouvert', IN_PROGRESS: 'En cours', RESOLVED: 'Résolu', CLOSED: 'Clôturé' }
const priorities = { LOW: 'Basse', MEDIUM: 'Moyenne', HIGH: 'Haute', CRITICAL: 'Critique' }
function TicketTitle({ ticket }: { ticket: TicketResponse }) {
  const location = useTicketLocation()
  const title =
    typeof ticket.title === 'string' && ticket.title.trim() ? ticket.title : 'Sans titre'
  const id = ticket.id
  if (typeof id !== 'string' || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id))
    return <span>{title}</span>
  return (
    <Link
      to={location('/tickets/' + id)}
      className="grid gap-1 rounded font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      {title}
      <code className="text-xs font-normal text-muted-foreground" title={id}>
        #{id.slice(0, 8)}
      </code>
    </Link>
  )
}

export default function TicketTable({
  tickets,
  userId,
}: {
  tickets: TicketResponse[]
  userId: string
}) {
  const columns: ColumnDef<TicketResponse>[] = [
    {
      accessorKey: 'title',
      header: 'Ticket',
      cell: ({ row }) => <TicketTitle ticket={row.original} />,
    },
    {
      accessorKey: 'status',
      header: 'Statut',
      cell: ({ row }) => {
        const status = row.original.status
        if (typeof status !== 'string' || !Object.hasOwn(statuses, status)) return 'Inconnu'
        return (
          <Badge
            tone={status === 'RESOLVED' ? 'success' : status === 'CLOSED' ? 'neutral' : 'info'}
          >
            {statuses[status]}
          </Badge>
        )
      },
    },
    {
      accessorKey: 'priority',
      header: 'Priorité',
      cell: ({ row }) => {
        const priority = row.original.priority
        if (typeof priority !== 'string' || !Object.hasOwn(priorities, priority)) return 'Inconnue'
        return (
          <Badge
            tone={priority === 'CRITICAL' ? 'danger' : priority === 'HIGH' ? 'warning' : 'neutral'}
          >
            {priorities[priority]}
          </Badge>
        )
      },
    },
    {
      accessorKey: 'createdAt',
      header: 'Créé le',
      cell: ({ row }) => {
        const date = row.original.createdAt
        return typeof date === 'string' && Number.isFinite(Date.parse(date)) ? (
          <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
        ) : (
          'Date indisponible'
        )
      },
    },
    {
      accessorKey: 'assignedTo',
      header: 'Affectation',
      cell: ({ row }) => {
        const id = row.original.assignedTo
        if (typeof id !== 'string' || !id) return 'Non affecté'
        return id.toLowerCase() === userId.toLowerCase() ? (
          'Vous'
        ) : (
          <code className="text-xs">{id}</code>
        )
      },
    },
  ]
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table v8 conserve un état mutable, garder ce rendu hors du compilateur React.
  const table = useReactTable({ data: tickets, columns, getCoreRowModel: getCoreRowModel() })
  return (
    <Table className="tickets" caption="Liste des tickets">
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => (
              <th key={header.id} scope="col">
                {flexRender(header.column.columnDef.header, header.getContext())}
              </th>
            ))}
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => (
          <tr key={row.id} className="bg-card hover:bg-accent">
            {row.getVisibleCells().map((cell) => (
              <td key={cell.id} className="wrap-anywhere">
                {cell.column.id !== 'title' && (
                  <span aria-hidden className="ticket-label">
                    {cell.column.columnDef.header as string}
                  </span>
                )}
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  )
}
