import { ArrowRight, CircleCheck, Eye, EyeOff, TicketCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { api, setAccessToken } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import type { LoginRequestWritable, LoginResponse } from '@/api/generated/types.gen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FormField } from '@/components/ui/form-field'
import { env } from '@/config/env'

export function LoginPage() {
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const [visible, setVisible] = useState(false)
  const [connected, setConnected] = useState(false)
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
      setAccessToken(data.accessToken)
      reset()
      setConnected(true)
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
          {connected ? (
            <CircleCheck size={30} aria-hidden />
          ) : (
            <TicketCheck size={30} aria-hidden />
          )}
        </div>
        {connected ? (
          <h1 role="status">Connexion réussie</h1>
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
              <div className="relative">
                <FormField
                  label="Mot de passe"
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  readOnly={isSubmitting}
                  className="pr-12"
                  {...register('password', {
                    validate: (value) => !!value.trim() || 'Saisissez votre mot de passe.',
                  })}
                  error={errors.password?.message}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-8 text-muted-foreground"
                  aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </Button>
              </div>
              {errors.root?.message && (
                <div role="alert" className="text-sm text-destructive">
                  {errors.root.message}
                </div>
              )}
              <Button type="submit" className="mt-1 min-h-12" disabled={isSubmitting}>
                {isSubmitting ? 'Connexion en cours…' : 'Se connecter'}
                <ArrowRight aria-hidden />
              </Button>
            </form>
          </>
        )}
      </Card>
    </main>
  )
}
