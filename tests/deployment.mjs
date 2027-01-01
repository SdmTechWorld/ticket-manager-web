import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'

const project = 'deployment-' + randomUUID()
const api = process.env.API_DIR || '../codex-api-demo'
const env = {
  ...process.env,
  POSTGRES_DB: 'tickets',
  POSTGRES_USER: 'postgres',
  POSTGRES_PASSWORD: randomBytes(24).toString('hex'),
  JWT_SIGNING_KEY: randomBytes(32).toString('base64'),
}

function compose(...args) {
  return execFileSync(
    'docker',
    [
      'compose',
      '--env-file',
      '/dev/null',
      '-p',
      project,
      '-f',
      api + '/compose.yaml',
      '-f',
      'tests/compose.web.yaml',
      ...args,
    ],
    { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  ).trim()
}

const email = randomUUID() + '@example.org'
const password = randomUUID()
const title = 'Vérification de la persistance'
const description = 'Ce ticket doit survivre à la recréation des conteneurs.'

async function visit(browser, path, register) {
  compose('up', '--wait', '--wait-timeout', '180')
  const baseURL = 'http://' + compose('port', 'web', '8080')
  const page = await browser.newPage({ baseURL })
  if (register) {
    const result = await page.request.post('/api/v1/auth/register', {
      data: { name: 'Client', email, password },
    })
    expect(result.status()).toBe(201)
  }
  const response = await page.goto(path)
  expect(response.status()).toBe(200)
  await expect(page).toHaveURL(/\/login$/)
  await page.locator('input[type=email]').fill(email)
  await page.locator('input[type=password]').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(path)
  return page
}

async function checkTicket(page) {
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText(description)).toBeVisible()
}

const browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM })
try {
  compose('build', 'api')
  const page = await visit(browser, '/tickets', true)
  await page.getByRole('link', { name: 'Nouveau ticket' }).click()
  await page.getByLabel('Titre').fill(title)
  await page.getByLabel('Description').fill(description)
  await page.getByRole('button', { name: 'Créer le ticket' }).click()
  await checkTicket(page)
  const path = new URL(page.url()).pathname
  expect(path).toMatch(/^\/tickets\/[a-f0-9-]{36}$/)
  await page.close()

  console.log('Ticket créé. Recréation des conteneurs avec le volume existant.')
  compose('down')
  const fresh = await visit(browser, path, false)
  await checkTicket(fresh)
  console.log('Lien direct, reconnexion et persistance vérifiés.')
} finally {
  await browser.close()
  compose('down', '--volumes', '--rmi', 'local')
}
