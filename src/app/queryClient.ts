import { QueryClient } from '@tanstack/react-query'
import axios from 'axios'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry(failures, error) {
          if (failures > 0 || axios.isCancel(error) || !axios.isAxiosError(error)) return false
          if (error.response) return error.response.status >= 500 && error.response.status < 600
          return ['ERR_NETWORK', 'ETIMEDOUT', 'ECONNABORTED'].includes(error.code ?? '')
        },
      },
      mutations: { retry: false },
    },
  })
}
