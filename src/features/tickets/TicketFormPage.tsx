import { priorities } from './priorities'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type {
  CreateTicketRequest,
  TicketResponse,
  UpdateTicketRequest,
} from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { useTicketLocation } from '@/app/ticketLocation'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { refreshProfile } from '@/features/auth/session'
import { env } from '@/config/env'

function validateText(value: string, limit: number) {
  const length = Array.from(value.trim()).length
  if (!length) return 'Ce champ est obligatoire.'
  return length <= limit || 'Limitez la saisie à ' + limit + ' caractères.'
}

async function createTicket({ title, description, priority }: CreateTicketRequest) {
  const body: CreateTicketRequest = { title: title.trim(), description: description.trim() }
  if (priority && priority !== 'MEDIUM') body.priority = priority
  const { status, data } = await api.post<TicketResponse>('/tickets', body)
  if (
    status !== 201 ||
    data?.status !== 'OPEN' ||
    typeof data.id !== 'string' ||
    !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(data.id)
  )
    return null
  return data.id
}

async function updateTicket(id: string, { title, description }: UpdateTicketRequest) {
  const body: UpdateTicketRequest = { title: title.trim(), description: description.trim() }
  const { status, data } = await api.put<TicketResponse>('/tickets/' + id, body)
  return status === 200 &&
    typeof data?.id === 'string' &&
    data.id.toLowerCase() === id.toLowerCase()
    ? id
    : null
}

export function TicketFormPage({
  userId,
  ticket,
}: {
  userId: string
  ticket?: TicketResponse & { id: string }
}) {
  const heading = ticket ? 'Modifier le ticket' : 'Nouveau ticket'
  const navigate = useNavigate()
  const location = useTicketLocation()
  const client = useQueryClient()
  const keys = queryKeys(userId)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateTicketRequest>({
    defaultValues: ticket
      ? {
          title: typeof ticket.title === 'string' ? ticket.title : '',
          description: typeof ticket.description === 'string' ? ticket.description : '',
        }
      : { priority: 'MEDIUM' },
  })
  const { mutate, isPending } = useMutation({
    mutationFn: (values: CreateTicketRequest) =>
      ticket ? updateTicket(ticket.id, values) : createTicket(values),
    onSuccess() {
      if (ticket) {
        const detail = { queryKey: keys.ticketView(ticket.id) }
        // Un premier GET lancé avant la fin du PUT peut encore renvoyer l’ancienne version.
        void client.cancelQueries(detail)
        void client.invalidateQueries(detail)
      }
      void client.invalidateQueries({ queryKey: keys.ticketLists })
      void client.invalidateQueries({ queryKey: keys.dashboard })
    },
  })
  const submit = handleSubmit((values) => {
    if (isPending) return
    mutate(values, {
      onSuccess(id) {
        if (id) void navigate(location('/tickets/' + id), { replace: true })
        else
          setError('root', {
            message: ticket
              ? 'Modification non confirmée. Vérifiez le ticket avant de réessayer.'
              : 'Création non confirmée. Vérifiez la liste des tickets avant de réessayer.',
          })
      },
      onError(cause) {
        const error = normalizeApiError(cause)
        if (!error) return
        if (ticket && (error.status === 403 || error.status === 404)) {
          client.removeQueries({
            queryKey: keys.root,
            predicate: (query) => query.getObserversCount() === 0,
          })
          if (error.status === 403) void refreshProfile(client, userId)
          void navigate('/' + error.status, { replace: true })
          return
        }
        for (const field of ['title', 'description', 'priority'] as const) {
          const message = error.fieldErrors.get(field)?.join(' ')
          if (message) setError(field, { message })
        }
        setError('root', { message: error.message })
      },
    })
  })
  return (
    <>
      <title>{heading + ' · ' + env.appName}</title>
      <Breadcrumbs title={heading} />
      <h1 className="mb-6">{heading}</h1>
      <Card className="max-w-3xl p-5 sm:p-8">
        <form noValidate onSubmit={submit} aria-busy={isPending} className="grid gap-6">
          <FormField
            label="Titre"
            required
            readOnly={isPending}
            placeholder="Ex. Impossible de me connecter au portail"
            hint="150 caractères maximum"
            error={errors.title?.message}
            {...register('title', { validate: (value) => validateText(value, 150) })}
          />
          <FormField
            as="textarea"
            label="Description"
            required
            rows={5}
            readOnly={isPending}
            placeholder="Décrivez le problème et les étapes pour le reproduire."
            hint="5 000 caractères maximum"
            error={errors.description?.message}
            {...register('description', { validate: (value) => validateText(value, 5000) })}
          />
          {!ticket && (
            <FormField
              as="select"
              label="Priorité"
              wrapperClassName="sm:max-w-xs"
              disabled={isPending}
              error={errors.priority?.message}
              {...register('priority')}
            >
              {Object.entries(priorities).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </FormField>
          )}
          {errors.root && (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.message}
            </p>
          )}
          <Button type="submit" disabled={isPending} className="sm:justify-self-end">
            {ticket
              ? isPending
                ? 'Enregistrement…'
                : 'Enregistrer les modifications'
              : isPending
                ? 'Création en cours…'
                : 'Créer le ticket'}
          </Button>
        </form>
      </Card>
    </>
  )
}
