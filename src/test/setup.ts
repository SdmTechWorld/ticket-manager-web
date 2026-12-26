import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from './server'

const unexpected: string[] = []

beforeAll(() => {
  server.listen({
    onUnhandledFrame({ frame }) {
      // Un composant peut intercepter le rejet de fetch. Vérifier aussi après le test.
      const message = 'Requête non simulée (' + frame.protocol + ')'
      unexpected.push(message)
      throw new Error(message)
    },
  })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  if (unexpected.length) throw new Error(unexpected.splice(0).join('\n'))
})

afterAll(() => server.close())
