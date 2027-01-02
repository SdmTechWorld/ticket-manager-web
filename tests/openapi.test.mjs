import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createClient } from '@hey-api/openapi-ts'

const input = './openapi/ticket-manager.json'

test('le contrat expose les ressources Spring Boot et leurs schémas', async () => {
  const spec = JSON.parse(await readFile(input, 'utf8'))
  assert.match(spec.openapi, /^3\./)
  for (const path of [
    'auth/login',
    'auth/refresh',
    'auth/logout',
    'tickets',
    'tickets/{id}/comments',
    'users',
    'agents',
    'dashboard/stats',
  ]) {
    assert.ok(spec.paths['/api/v1/' + path], path)
  }
  assert.equal(spec.components.schemas.TicketResponse.properties.id.format, 'uuid')
})

test('les types versionnés correspondent au contrat OpenAPI', async (t) => {
  const output = await mkdtemp(join(tmpdir(), 'ticket-openapi-'))
  t.after(() => rm(output, { recursive: true, force: true }))
  await createClient({ input, output, plugins: ['@hey-api/typescript'] })
  const committed = 'src/api/generated'
  const files = (await readdir(output)).sort()
  assert.ok(files.includes('types.gen.ts'))
  assert.deepEqual((await readdir(committed)).sort(), files)
  for (const file of files) {
    const expected = await readFile(join(output, file), 'utf8')
    const actual = await readFile(join(committed, file), 'utf8')
    assert.ok(actual === expected, file + ' diffère du contrat. Relancer npm run api:generate.')
  }
})
