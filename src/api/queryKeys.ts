import type { ListData, List1Data, List2Data } from './generated/types.gen'

export function queryKeys(userId: string) {
  const root = ['user', userId] as const
  const ticketLists = [...root, 'tickets', 'list'] as const
  const userLists = [...root, 'users', 'list'] as const
  const ticket = (id: string) => [...root, 'tickets', 'detail', id.toLowerCase()] as const

  return {
    root,
    me: [...root, 'me'] as const,
    agents: [...root, 'agents'] as const,
    dashboard: [...root, 'dashboard'] as const,
    ticketLists,
    tickets: (params: ListData['query'] = {}) => [...ticketLists, { ...params }] as const,
    ticket,
    ticketView: (id: string) => [...ticket(id), 'view'] as const,
    ticketEdit: (id: string) => [...ticket(id), 'edit'] as const,
    comments: (id: string, params: List1Data['query'] = {}) =>
      [...ticket(id), 'comments', { ...params }] as const,
    userLists,
    users: (params: List2Data['query'] = {}) => [...userLists, { ...params }] as const,
  }
}
