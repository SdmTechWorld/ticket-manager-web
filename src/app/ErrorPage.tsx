import { ArrowLeft, FileQuestion, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { env } from '@/config/env'

const errors = {
  403: {
    title: 'Accès interdit',
    message: 'Votre compte ne vous permet pas de consulter cette page.',
    icon: ShieldAlert,
  },
  404: {
    title: 'Page introuvable',
    message: 'Vérifiez l’adresse ou utilisez le lien ci-dessous pour continuer.',
    icon: FileQuestion,
  },
}

export function ErrorPage({ code, home }: { code: keyof typeof errors; home?: string }) {
  const { title, message, icon: Icon } = errors[code]
  return (
    <Card className="mx-auto max-w-xl p-6 sm:p-10">
      <title>{code + ' · ' + title + ' · ' + env.appName}</title>
      <div className="mb-6 flex items-center gap-3 text-secondary-foreground">
        <span className="grid size-12 place-items-center rounded-xl bg-secondary">
          <Icon size={26} aria-hidden />
        </span>
        <span className="font-mono text-sm font-semibold">Erreur {code}</span>
      </div>
      <h1>{title}</h1>
      <p>{message}</p>
      <Button asChild className="mt-6 min-h-11">
        <Link to={home ?? '/'}>
          <ArrowLeft aria-hidden />
          {home ? 'Retour à mon espace' : 'Retour à l’accueil'}
        </Link>
      </Button>
    </Card>
  )
}
