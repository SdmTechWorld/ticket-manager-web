import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import { useContext } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { logout } from '@/api/client'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { CurrentUser } from './SessionProvider'

export default function AccountMenu() {
  const user = useContext(CurrentUser)
  const { key } = useLocation()
  if (!user) return null

  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toLocaleUpperCase('fr')

  return (
    <DropdownMenu
      key={key}
      trigger={
        <Button
          type="button"
          variant="ghost"
          className="h-11 rounded-full tracking-normal max-sm:size-11 max-sm:has-[>svg]:px-0"
          aria-label={'Menu du compte de ' + user.name}
        >
          <span
            aria-hidden
            className="grid size-9 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
          >
            {initials}
          </span>
          <span className="hidden max-w-40 truncate sm:inline">{user.name}</span>
          <ChevronDown aria-hidden className="hidden sm:block" />
        </Button>
      }
    >
      <div className="mb-1 w-60 max-w-full border-b border-border px-3 py-3 text-sm wrap-anywhere">
        <div className="font-semibold">{user.name}</div>
        <div className="text-muted-foreground">{user.email}</div>
      </div>
      <DropdownMenuItem asChild className="flex min-h-11 items-center gap-3">
        <Link to="/profile">
          <UserRound size={18} aria-hidden />
          Mon profil
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem
        className="flex min-h-11 items-center gap-3 text-destructive"
        onSelect={logout}
      >
        <LogOut size={18} aria-hidden />
        Se déconnecter
      </DropdownMenuItem>
    </DropdownMenu>
  )
}
