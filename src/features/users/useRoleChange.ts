import axios from 'axios'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { normalizeApiError } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import type { ProblemDetail, UserResponse } from '@/api/generated/types.gen'
import { refreshPermissions, type Profile } from '@/features/auth/session'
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
        await refreshPermissions(client, userId)
        return
      }
      await Promise.all(
        [keys.userLists, keys.dashboard, keys.agents].map(async (queryKey) => {
          await client.cancelQueries({ queryKey })
          await client.invalidateQueries({ queryKey })
        }),
      )
    },
    onError: (error) => {
      if (normalizeApiError(error)?.status === 403) {
        void refreshPermissions(client, userId)
      }
    },
  })
}

// Spring distingue ces deux conflits par detail, sans code métier stable.
export function roleChangeError(error: unknown) {
  if (!axios.isAxiosError<ProblemDetail>(error) || error.response?.status !== 409)
    return 'Impossible de modifier le rôle. Vérifiez le compte et réessayez.'

  switch (error.response.data?.detail) {
    case 'At least one administrator must remain.':
      return 'Rôle inchangé. Ce compte est le dernier administrateur. Donnez d’abord le rôle Administrateur à un autre compte.'
    case "Reassign or unassign this agent's tickets first.":
      return 'Rôle inchangé. Des tickets sont encore affectés à cet agent. Réaffectez-les ou retirez leur affectation avant de réessayer.'
    default:
      return 'Impossible de modifier le rôle en raison d’un conflit. Le rôle reste inchangé. Actualisez la liste avant de réessayer.'
  }
}
