import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { CreateTicketRequest, TicketResponse } from '@/api/generated/types.gen'
import { queryKeys } from '@/api/queryKeys'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { useTicketLocation } from '@/app/ticketLocation'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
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

export function CreateTicketPage({ userId }: { userId: string }) {
  const navigate = useNavigate()
  const location = useTicketLocation()
  const client = useQueryClient()
  const keys = queryKeys(userId)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateTicketRequest>({ defaultValues: { priority: 'MEDIUM' } })
  const { mutate, isPending } = useMutation({
    mutationFn: createTicket,
    onSuccess() {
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
            message: 'Création non confirmée. Vérifiez la liste des tickets avant de réessayer.',
          })
      },
      onError(cause) {
        const error = normalizeApiError(cause)
        if (!error) return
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
      <title>{'Nouveau ticket · ' + env.appName}</title>
      <Breadcrumbs title="Nouveau ticket" />
      <h1 className="mb-6">Nouveau ticket</h1>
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
          <FormField
            as="select"
            label="Priorité"
            wrapperClassName="sm:max-w-xs"
            disabled={isPending}
            error={errors.priority?.message}
            {...register('priority')}
          >
            <option value="LOW">Basse</option>
            <option value="MEDIUM">Moyenne</option>
            <option value="HIGH">Haute</option>
            <option value="CRITICAL">Critique</option>
          </FormField>
          {errors.root && (
            <p role="alert" className="text-sm text-destructive">
              {errors.root.message}
            </p>
          )}
          <Button type="submit" disabled={isPending} className="sm:justify-self-end">
            {isPending ? 'Création en cours…' : 'Créer le ticket'}
          </Button>
        </form>
      </Card>
    </>
  )
}
