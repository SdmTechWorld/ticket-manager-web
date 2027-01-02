import { http, HttpResponse } from 'msw'
import { server } from './server'
import { env } from '@/config/env'

export const agentId = '10000000-0000-4000-8000-000000000001'
export const secondId = '20000000-0000-4000-8000-000000000002'
export function mockAgents() {
  server.use(
    http.get(env.apiBasePath + '/agents', () =>
      HttpResponse.json({
        items: [
          { id: agentId, name: 'Alex' },
          { id: secondId, name: 'Sam' },
        ],
        page: 0,
        size: 100,
        totalPages: 1,
        totalElements: 2,
      }),
    ),
  )
}
