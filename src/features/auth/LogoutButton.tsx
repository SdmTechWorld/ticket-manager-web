import { LogOut } from 'lucide-react'
import { useContext } from 'react'
import { logout } from '@/api/client'
import { Button } from '@/components/ui/button'
import { CurrentUser } from './SessionProvider'

export function LogoutButton() {
  const user = useContext(CurrentUser)
  if (!user) return null
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={logout}
      aria-label="Se déconnecter"
      title="Se déconnecter"
    >
      <LogOut aria-hidden />
      <span className="hidden sm:inline">Se déconnecter</span>
    </Button>
  )
}
