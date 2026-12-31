import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import type { UserResponse } from '@/api/generated/types.gen'
import { refreshProfile, type Profile } from '@/features/auth/session'
import type { RoleChange } from './RoleDialog'

export function useRoleChange(userId: string) {
  const client = useQueryClient()
  const keys = queryKeys(userId)
  return useMutation({
    mutationFn: async ({ id, role }: RoleChange) => {
      const { data } = await api.patch<UserResponse>('/users/' + id + '/role', { role })
      if (
        typeof data?.id !== 'string' ||
        data.id.toLowerCase() !== id.toLowerCase() ||
        data.role !== role
      )
        throw new Error('Changement non confirmé')
    },
    onSuccess: async (_, { id, role }) => {
      if (id.toLowerCase() === userId.toLowerCase()) {
        // Retirer les anciens droits même si la relecture du profil échoue.
        client.setQueryData<Profile>(keys.me, (profile) => profile && { ...profile, role })
        const profileQuery = client.getQueryCache().find({ queryKey: keys.me })
        client.removeQueries({
          queryKey: keys.root,
          predicate: (query) => query !== profileQuery,
        })
        await refreshProfile(client, userId)
        return
      }
      await Promise.all(
        [keys.userLists, keys.dashboard].map(async (queryKey) => {
          await client.cancelQueries({ queryKey })
          await client.invalidateQueries({ queryKey })
        }),
      )
    },
    onError: (error) => {
      if (normalizeApiError(error)?.status === 403) {
        client.removeQueries({ queryKey: keys.userLists })
        void refreshProfile(client, userId)
      }
    },
  })
}
