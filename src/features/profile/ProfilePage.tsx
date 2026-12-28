import { CalendarDays, Fingerprint, Mail } from 'lucide-react'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { env } from '@/config/env'
import type { Profile } from '@/features/auth/session'

const roles = { CUSTOMER: 'Client', AGENT: 'Agent', ADMIN: 'Administrateur' }
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })

export function ProfilePage({ profile }: { profile: Profile }) {
  const created = profile.createdAt ? Date.parse(profile.createdAt) : NaN
  return (
    <>
      <title>{'Mon profil · ' + env.appName}</title>
      <Breadcrumbs title="Mon profil" />
      <Card className="overflow-hidden">
        <div className="border-b border-border bg-secondary px-6 py-7 sm:px-10">
          <h1>Mon profil</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-xl font-semibold wrap-anywhere">{profile.name}</span>
            <Badge className="bg-card text-secondary-foreground">{roles[profile.role]}</Badge>
          </div>
        </div>
        <dl className="divide-y divide-border px-6 sm:px-10">
          {[
            { label: 'Adresse e-mail', icon: Mail, value: profile.email },
            {
              label: 'Compte créé le',
              icon: CalendarDays,
              value: Number.isFinite(created) ? (
                <time dateTime={profile.createdAt}>{dateFormat.format(created)}</time>
              ) : (
                'Date indisponible'
              ),
            },
            {
              label: 'Identifiant',
              icon: Fingerprint,
              value: <code className="text-sm">{profile.id}</code>,
            },
          ].map(({ label, icon: Icon, value }) => (
            <div
              key={label}
              className="grid gap-2 py-5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center"
            >
              <dt className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <Icon size={18} aria-hidden />
                {label}
              </dt>
              <dd className="wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  )
}
