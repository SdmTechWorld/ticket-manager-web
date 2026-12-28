import { useTicketLocation } from './ticketLocation'
import { Menu, Plus, X } from 'lucide-react'
import { lazy, Suspense, useContext, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ThemePicker } from '@/components/theme-picker'
import { Button } from '@/components/ui/button'
import { env } from '@/config/env'
import { CurrentUser } from '@/features/auth/SessionProvider'

import type { Profile } from '@/features/auth/session'
import { routes } from './routes'

const AccountMenu = lazy(() => import('@/features/auth/AccountMenu'))

function Sidebar({ role, focusContent }: { role: Profile['role']; focusContent: () => void }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  const ticketLocation = useTicketLocation()
  function follow() {
    setOpen(false)
    focusContent()
  }
  return (
    <aside
      className="flex flex-wrap gap-3 lg:flex-col lg:gap-6"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          setOpen(false)
          toggle.current?.focus()
        }
      }}
    >
      <Button
        ref={toggle}
        variant="outline"
        className="min-h-11 lg:hidden"
        aria-expanded={open}
        aria-controls="navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? <X aria-hidden /> : <Menu aria-hidden />} Menu
      </Button>
      <Button
        asChild
        className="min-h-11 grow lg:grow-0"
        variant={pathname === '/tickets/new' ? 'secondary' : 'default'}
      >
        <Link to={ticketLocation('/tickets/new')} onClick={follow}>
          <Plus aria-hidden />
          Nouveau ticket
        </Link>
      </Button>
      <nav
        aria-label="Navigation principale"
        id="navigation"
        className={open ? 'grid w-full gap-1' : 'hidden w-full gap-1 lg:grid'}
      >
        {routes.map(({ path: to, title: label, icon: Icon, roles }) => {
          if (!Icon || !roles.includes(role)) return null
          return (
            <NavLink
              key={to}
              to={to === '/tickets' ? ticketLocation(to) : to}
              end
              onClick={follow}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-semibold text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:bg-secondary aria-[current=page]:text-secondary-foreground"
            >
              <Icon size={19} aria-hidden />
              {label}
            </NavLink>
          )
        })}
      </nav>
    </aside>
  )
}

export function AppLayout({ children }: { children: ReactNode }) {
  const profile = useContext(CurrentUser)
  const { pathname, key } = useLocation()
  const workspace = profile && pathname !== '/'
  const content = useRef<HTMLElement>(null)
  function focusContent() {
    content.current?.focus()
  }
  return (
    <>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
        onClick={(event) => {
          event.preventDefault()
          focusContent()
        }}
      >
        Aller au contenu
      </a>
      <header>
        <div>
          <span className="logo shrink-0" aria-hidden="true">
            ✓
          </span>
          <span className="truncate max-sm:text-base" title={env.appName}>
            {env.appName}
          </span>
          <ThemePicker />
          {profile && (
            <Suspense fallback={<span className="size-11 shrink-0" aria-hidden />}>
              <AccountMenu />
            </Suspense>
          )}
        </div>
      </header>
      <div className={workspace ? 'workspace' : undefined}>
        {workspace && <Sidebar role={profile.role} key={key} focusContent={focusContent} />}
        <main
          id="contenu"
          ref={content}
          tabIndex={-1}
          className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <Suspense fallback={<div role="status">Chargement…</div>}>{children}</Suspense>
        </main>
      </div>
    </>
  )
}
