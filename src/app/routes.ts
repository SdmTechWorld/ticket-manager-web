import { ChartColumn, Ticket, UserRound, Users, type LucideIcon } from 'lucide-react'
import type { Profile } from '@/features/auth/session'

const all: Profile['role'][] = ['CUSTOMER', 'AGENT', 'ADMIN']
type AppRoute = {
  path: string
  title: string
  roles: Profile['role'][]
  icon?: LucideIcon
}

export const routes: AppRoute[] = [
  { path: '/tickets', title: 'Tickets', icon: Ticket, roles: all },
  { path: '/tickets/new', title: 'Nouveau ticket', roles: all },
  { path: '/profile', title: 'Mon profil', icon: UserRound, roles: all },
  { path: '/dashboard', title: 'Tableau de bord', icon: ChartColumn, roles: ['AGENT', 'ADMIN'] },
  { path: '/admin/users', title: 'Utilisateurs', icon: Users, roles: ['ADMIN'] },
  { path: '/tickets/:id', title: 'Détail du ticket', roles: all },
  { path: '/tickets/:id/edit', title: 'Modifier le ticket', roles: all },
]
