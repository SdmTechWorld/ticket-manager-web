import { useQueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { watchChecking, sessionChecking, observeTabs, renewSession } from './renewal'
import { useEffect, useSyncExternalStore, createContext, type ReactNode } from 'react'
import { useSessionProfile, type Profile } from './session'

export const CurrentUser = createContext<Profile | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const profile = useSessionProfile()
  const client = useQueryClient()
  const checking = useSyncExternalStore(watchChecking, sessionChecking)
  useEffect(() => {
    if (!env.sessionRenewal) return
    void renewSession(client)
    return observeTabs()
  }, [client])
  if (checking) return <p role="status">Vérification de la session…</p>
  return <CurrentUser.Provider value={profile ?? null}>{children}</CurrentUser.Provider>
}
