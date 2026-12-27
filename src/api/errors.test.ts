import axios from 'axios'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { api } from './client'
import { normalizeApiError } from './errors'

async function failure(response: Response) {
  server.use(http.post(env.apiBasePath + '/tickets', () => response))
  return api.post('/tickets').then(() => {
    throw new Error('Échec HTTP attendu')
  }, normalizeApiError)
}

test('regroupe les messages valides par champ et conserve leur ordre', async () => {
  const error = await failure(
    HttpResponse.json(
      {
        errors: [
          { field: 'title', message: 'Obligatoire' },
          null,
          {},
          { field: 42, message: 'Erreur' },
          { field: 'title', message: [] },
          { field: ' ', message: 'Erreur' },
          { field: 'title', message: ' ' },
          { field: 'description', message: 'Trop longue' },
          { field: 'title', message: 'Format invalide' },
        ],
      },
      { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
    ),
  )
  expect(error?.fieldErrors).toEqual(
    new Map([
      ['title', ['Obligatoire', 'Format invalide']],
      ['description', ['Trop longue']],
    ]),
  )
})

test.each([
  [400, 'Vérifiez'],
  [401, 'Session'],
  [403, 'accès'],
  [404, 'introuvable'],
  [409, 'conflit'],
  [502, 'Réessayez'],
] as const)('réponse HTML %i sans détail technique', async (status, text) => {
  const error = await failure(HttpResponse.html('<h1>Trace interne</h1>', { status }))
  expect(error).toEqual({ status, message: expect.stringContaining(text), fieldErrors: new Map() })
  expect(error?.message).not.toContain('Trace interne')
})

test('le statut HTTP prime sur le corps et les détails du serveur restent privés', async () => {
  const error = await failure(
    HttpResponse.json(
      { status: 400, detail: 'SQL', errors: [{ field: 'title', message: 'SQL' }] },
      { status: 500 },
    ),
  )
  expect(error).toEqual({
    status: 500,
    message: 'Une erreur est survenue. Réessayez plus tard.',
    fieldErrors: new Map(),
  })
})

test('distingue panne réseau, annulation et erreur inattendue', async () => {
  expect((await failure(HttpResponse.error()))?.message).toContain('connexion')
  expect(normalizeApiError(new axios.CanceledError())).toBeNull()
  expect(normalizeApiError(new Error('SQL'))?.message).toBe(
    'Une erreur est survenue. Réessayez plus tard.',
  )
})
