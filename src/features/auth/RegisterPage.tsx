import { Link } from 'react-router-dom'
import { PasswordField } from './PasswordField'
import { ArrowRight, CircleCheck, UserPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { RegistrationRequestWritable } from '@/api/generated/types.gen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { env } from '@/config/env'

export function RegisterPage() {
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const [created, setCreated] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    reset,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationRequestWritable>()

  async function signup({ name, email, password }: RegistrationRequestWritable) {
    if (pending.current) return
    pending.current = new AbortController()
    try {
      const body: RegistrationRequestWritable = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      }
      const { status } = await api.post('/auth/register', body, { signal: pending.current.signal })
      if (status !== 201) {
        setError('root', { message: 'Inscription non confirmée. Réessayez plus tard.' })
        return
      }
      reset()
      setCreated(true)
    } catch (cause) {
      const error = normalizeApiError(cause)
      if (!error) return
      if (error.status === 409) {
        resetField('password', { defaultValue: '' })
        setError(
          'email',
          { message: 'Cette adresse e-mail est déjà utilisée.' },
          { shouldFocus: true },
        )
        return
      }
      for (const name of ['name', 'email', 'password'] as const) {
        const message = error.fieldErrors.get(name)?.join(' ')
        if (message) setError(name, { message })
      }
      setError('root', {
        message: error.message,
      })
    } finally {
      pending.current = null
    }
  }

  return (
    <main className="grid min-h-[calc(100svh-73px)] place-items-center">
      <title>{'Inscription · ' + env.appName}</title>
      <Card className="w-full max-w-md p-6 sm:p-10">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
          {created ? <CircleCheck size={30} aria-hidden /> : <UserPlus size={30} aria-hidden />}
        </div>
        {created ? (
          <>
            <h1 role="status">Compte créé</h1>
            <p>Vous pouvez maintenant vous connecter.</p>
            <Button asChild className="mt-6 w-full min-h-12">
              <Link to="/login">
                Se connecter
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </>
        ) : (
          <>
            <h1>Créer un compte</h1>

            <form
              method="post"
              noValidate
              onSubmit={(event) => handleSubmit(signup)(event)}
              className="mt-7 grid gap-5"
            >
              <FormField
                label="Nom"
                autoComplete="name"
                placeholder="Camille Martin"
                required
                readOnly={isSubmitting}
                {...register('name', {
                  validate: (value) =>
                    !value.trim()
                      ? 'Saisissez votre nom.'
                      : Array.from(value.trim()).length <= 100 ||
                        'Limitez le nom à 100 caractères.',
                })}
                error={errors.name?.message}
              />
              <FormField
                label="Adresse e-mail"
                type="email"
                autoComplete="email"
                placeholder="vous@exemple.fr"
                required
                readOnly={isSubmitting}
                {...register('email', {
                  maxLength: { value: 254, message: 'Limitez l’adresse à 254 caractères.' },
                  required: 'Saisissez votre adresse e-mail.',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Saisissez une adresse e-mail valide.',
                  },
                })}
                error={errors.email?.message}
              />
              <PasswordField
                autoComplete="new-password"
                hint="12 caractères minimum, 72 octets maximum."
                readOnly={isSubmitting}
                registration={register('password', {
                  validate: (value) =>
                    !value.trim() || Array.from(value).length < 12
                      ? 'Utilisez au moins 12 caractères, pas uniquement des espaces.'
                      : new TextEncoder().encode(value).length <= 72 ||
                        'Le mot de passe dépasse 72 octets UTF-8.',
                })}
                error={errors.password?.message}
              />
              {errors.root?.message && (
                <div role="alert" className="text-sm text-destructive">
                  {errors.root.message}
                </div>
              )}
              <Button type="submit" className="mt-1 min-h-12" disabled={isSubmitting}>
                {isSubmitting ? 'Création en cours…' : 'Créer mon compte'}
                <ArrowRight aria-hidden />
              </Button>
            </form>
            <p className="text-center text-sm">
              Déjà un compte ?{' '}
              <Button asChild variant="link" className="px-1">
                <Link to="/login">Se connecter</Link>
              </Button>
            </p>
          </>
        )}
      </Card>
    </main>
  )
}
