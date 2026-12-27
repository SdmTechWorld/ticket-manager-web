import { AxiosError, CanceledError } from 'axios'
import { expect, test, vi } from 'vitest'
import { queryKeys } from '@/api/queryKeys'
import { createQueryClient } from './queryClient'

const keys = queryKeys('alice')

test('isole les comptes, filtres, pages et conversations dans le cache', async () => {
  const client = createQueryClient()
  const queryFn = vi.fn(async () => ['résultat'])
  const queryKey = keys.tickets({ page: 0, status: 'OPEN' })
  await client.fetchQuery({ queryKey, queryFn })
  await client.fetchQuery({ queryKey: keys.tickets({ status: 'OPEN', page: 0 }), queryFn })
  expect(queryFn).toHaveBeenCalledTimes(1)
  expect(client.getQueryData(queryKeys('bob').tickets({ page: 0, status: 'OPEN' }))).toBeUndefined()
  expect(client.getQueryData(keys.tickets({ page: 1, status: 'OPEN' }))).toBeUndefined()
  expect(client.getQueryData(keys.tickets({ page: 0, status: 'CLOSED' }))).toBeUndefined()
  client.setQueryData(keys.comments('a'), ['message'])
  expect(client.getQueryData(keys.comments('b'))).toBeUndefined()
  await client.invalidateQueries({ queryKey: keys.ticketLists })
  expect(client.getQueryState(queryKey)?.isInvalidated).toBe(true)
  expect(client.getQueryState(keys.comments('a'))?.isInvalidated).toBe(false)
})

function httpError(status: number) {
  return Object.assign(new AxiosError(), { response: { status } })
}

test.each([httpError(400), httpError(401), httpError(429), new CanceledError(), new Error()])(
  'ne rejoue pas une lecture refusée, annulée ou inattendue (%#)',
  async (error) => {
    const queryFn = vi.fn().mockRejectedValue(error)
    await expect(createQueryClient().fetchQuery({ queryKey: keys.me, queryFn })).rejects.toBe(error)
    expect(queryFn).toHaveBeenCalledTimes(1)
  },
)

test.each([httpError(503), new AxiosError('Réseau', 'ERR_NETWORK')])(
  'limite les lectures à un nouvel essai en cas de panne (%#)',
  async (error) => {
    const queryFn = vi.fn().mockRejectedValue(error)
    await expect(
      createQueryClient().fetchQuery({ queryKey: keys.dashboard, queryFn, retryDelay: 0 }),
    ).rejects.toBe(error)
    expect(queryFn).toHaveBeenCalledTimes(2)
  },
)

test('ne rejoue jamais une mutation en échec serveur', async () => {
  const client = createQueryClient()
  const error = httpError(503)
  const mutationFn = vi.fn().mockRejectedValue(error)
  const mutation = client.getMutationCache().build(client, { mutationFn })
  await expect(mutation.execute(undefined)).rejects.toBe(error)
  expect(mutationFn).toHaveBeenCalledTimes(1)
})
