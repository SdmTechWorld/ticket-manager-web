import { Link } from 'react-router-dom'
import { PasswordField } from './PasswordField'
import { ArrowRight, CircleCheck, TicketCheck } from 'lucide-react'
import { useContext, useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useQueryClient } from '@tanstack/react-query'
import { CurrentUser } from './SessionProvider'
import { loadSession } from './session'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { LoginRequestWritable, LoginResponse } from '@/api/generated/types.gen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { env } from '@/config/env'

export function LoginPage() {
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const client = useQueryClient()
  const profile = useContext(CurrentUser)
  const [checking, setChecking] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequestWritable>()

  async function login({ email, password }: LoginRequestWritable) {
    if (pending.current) return
    pending.current = new AbortController()
    try {
      const { data } = await api.post<LoginResponse>(
        '/auth/login',
        {
          email: email.trim().toLowerCase(),
          password,
        },
        { signal: pending.current.signal },
      )
      if (typeof data?.accessToken !== 'string' || !data.accessToken.trim()) {
        setError('root', { message: 'Connexion impossible. Réessayez plus tard.' })
        return
      }
      setChecking(true)
      try {
        await loadSession(client, data.accessToken, pending.current.signal)
      } catch (cause) {
        if (!pending.current.signal.aborted) {
          const error = normalizeApiError(cause)
          setError('root', {
            message:
              error?.status === 401
                ? error.message
                : 'Impossible de vérifier votre profil. Réessayez.',
          })
        }
        return
      } finally {
        setChecking(false)
      }
      reset()
    } catch (cause) {
      const error = normalizeApiError(cause)
      if (!error) return
      for (const name of ['email', 'password'] as const) {
        const message = error.fieldErrors.get(name)?.join(' ')
        if (message) setError(name, { message })
      }
      setError('root', {
        message: error.status === 401 ? 'Adresse e-mail ou mot de passe incorrect.' : error.message,
      })
    } finally {
      pending.current = null
    }
  }

  return (
    <main className="grid min-h-[calc(100svh-73px)] place-items-center">
      <title>{'Connexion · ' + env.appName}</title>
      <Card className="w-full max-w-md p-6 sm:p-10">
        <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
          {profile ? <CircleCheck size={30} aria-hidden /> : <TicketCheck size={30} aria-hidden />}
        </div>
        {profile ? (
          <>
            <h1 role="status">Connexion réussie</h1>
            <p className="wrap-anywhere">Bienvenue, {profile.name}.</p>
          </>
        ) : (
          <>
            <h1>Connexion</h1>
            <p>Connectez-vous pour retrouver vos tickets.</p>
            <form
              method="post"
              noValidate
              onSubmit={(event) => handleSubmit(login)(event)}
              className="mt-7 grid gap-5"
            >
              <FormField
                label="Adresse e-mail"
                type="email"
                autoComplete="username"
                placeholder="vous@exemple.fr"
                required
                readOnly={isSubmitting}
                {...register('email', {
                  required: 'Saisissez votre adresse e-mail.',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Saisissez une adresse e-mail valide.',
                  },
                })}
                error={errors.email?.message}
              />
              <PasswordField
                autoComplete="current-password"
                readOnly={isSubmitting}
                registration={register('password', {
                  validate: (value) => !!value.trim() || 'Saisissez votre mot de passe.',
                })}
                error={errors.password?.message}
              />
              {errors.root?.message && (
                <div role="alert" className="text-sm text-destructive">
                  {errors.root.message}
                </div>
              )}
              <Button type="submit" className="mt-1 min-h-12" disabled={isSubmitting}>
                {checking
                  ? 'Vérification du profil…'
                  : isSubmitting
                    ? 'Connexion en cours…'
                    : 'Se connecter'}
                <ArrowRight aria-hidden />
              </Button>
            </form>
            <p className="text-center text-sm">
              Pas encore de compte ?{' '}
              <Button asChild variant="link" className="px-1">
                <Link to="/register">Créer un compte</Link>
              </Button>
            </p>
          </>
        )}
      </Card>
    </main>
  )
}
