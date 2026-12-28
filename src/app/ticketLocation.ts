import { useLocation, matchPath } from 'react-router-dom'

// Conserver la chaîne brute, y compris son encodage et l’ordre des paramètres.
export function useTicketLocation() {
  const { pathname, search, hash } = useLocation()
  const inTickets = matchPath('/tickets/*', pathname)
  return (path: string) => (inTickets ? { pathname: path, search, hash } : { pathname: path })
}
