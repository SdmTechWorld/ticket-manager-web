import { expect, test } from 'vitest'
import { ticketActions } from './ticketActions'

const user = { id: crypto.randomUUID(), name: 'Camille', email: 'camille@example.org' }
const other = crypto.randomUUID()

test.each(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const)(
  'les droits du client restent limités à ses tickets en %s',
  (status) => {
    const profile = { ...user, role: 'CUSTOMER' as const }
    for (const createdBy of [user.id.toUpperCase(), other]) {
      const owner = createdBy !== other
      expect(ticketActions(profile, { createdBy, status })).toEqual({
        canView: owner,
        canEdit: owner && status === 'OPEN',
        canManage: false,
        canDelete: false,
        self: undefined,
        targets: [],
      })
    }
  },
)

test.each([
  ['OPEN', ['IN_PROGRESS']],
  ['IN_PROGRESS', ['RESOLVED']],
  ['RESOLVED', ['CLOSED', 'OPEN']],
  ['CLOSED', ['OPEN']],
  [undefined, []],
] as const)('les transitions du personnel correspondent au statut %s', (status, targets) => {
  for (const role of ['ADMIN', 'AGENT'] as const) {
    expect(ticketActions({ ...user, role }, { createdBy: other, status })).toEqual({
      canView: true,
      canEdit: true,
      canManage: true,
      canDelete: role === 'ADMIN',
      self: role === 'AGENT' ? user.id : undefined,
      targets,
    })
  }
})
