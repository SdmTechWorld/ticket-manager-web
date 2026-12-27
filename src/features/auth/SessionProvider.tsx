import { createContext, type ReactNode } from 'react'
import { useSessionProfile, type Profile } from './session'

export const CurrentUser = createContext<Profile | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const profile = useSessionProfile()
  return <CurrentUser.Provider value={profile ?? null}>{children}</CurrentUser.Provider>
}
