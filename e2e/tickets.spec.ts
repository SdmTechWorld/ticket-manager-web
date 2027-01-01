import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

const title = 'Connexion au réseau VPN'
const description = 'Le poste distant ne se connecte plus.'

async function signIn(page: Page, path: string, agent = false) {
  const db = process.env.E2E_DB_CONTAINER
  if (!db) throw new Error('Lancez npm run test:e2e pour créer la base isolée.')
  const email = randomUUID() + '@example.org'
  const password = randomUUID()
  const registration = await page.request.post('/api/v1/auth/register', {
    data: { name: agent ? 'Support' : 'Client', email, password },
  })
  expect(registration.status()).toBe(201)
  if (agent) {
    // L’inscription crée toujours un client. Seul le rôle du compte de test est préparé en SQL.
    const result = execFileSync(
      'docker',
      ['exec', '-i', db, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-v', 'email=' + email],
      {
        input: "UPDATE users SET role='AGENT' WHERE email=:'email' AND role='CUSTOMER';",
        encoding: 'utf8',
      },
    )
    expect(result.trim()).toBe('UPDATE 1')
  }
  await page.goto(path)
  await expect(page).toHaveURL(/\/login$/)
  await page.locator('input[type=email]').fill(email)
  await page.locator('input[type=password]').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(path)
}

async function createTicket(page: Page) {
  await signIn(page, '/tickets')
  await page.getByRole('link', { name: 'Nouveau ticket' }).click()
  await page.getByLabel('Titre').fill(title)
  await page.getByLabel('Description').fill(description)
  await page.getByRole('button', { name: 'Créer le ticket' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText(description)).toBeVisible()
  await expect(page).toHaveURL(/\/tickets\/[a-f0-9-]{36}$/)
  return new URL(page.url()).pathname
}

test('connexion et création puis refus du lien direct pour un autre client', async ({
  page,
  browser,
}) => {
  const path = await createTicket(page)
  const other = await browser.newPage()
  const denied = other.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/v1' + path,
  )
  await signIn(other, path)
  expect((await denied).status()).toBe(404)
  await expect(other.getByRole('heading', { name: 'Page introuvable' })).toBeVisible()
  await expect(other.getByText(title)).toHaveCount(0)
  await expect(other.getByText(description)).toHaveCount(0)
  await other.getByRole('link', { name: 'Retour à mon espace' }).click()
  await expect(other.getByText('Aucun ticket pour le moment.')).toBeVisible()
})

test('réponse agent, résolution et réouverture visibles par le client', async ({
  page,
  browser,
}) => {
  const path = await createTicket(page)
  const agent = await browser.newPage()
  await signIn(agent, path, true)
  await agent.getByRole('button', { name: 'Passer en cours' }).click()
  await expect(agent.getByText('En cours', { exact: true })).toBeVisible()
  const reply = 'Le réseau est de nouveau disponible.'
  await agent.getByLabel('Votre commentaire').fill(reply)
  await agent.getByRole('button', { name: 'Envoyer le commentaire' }).click()
  await expect(agent.getByText(reply, { exact: true })).toBeVisible()
  await agent.getByRole('button', { name: 'Marquer comme résolu' }).click()
  await expect(agent.getByText('Résolu', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Retour aux tickets' }).click()
  await page.getByRole('link', { name: new RegExp(title) }).click()
  await expect(page.getByText('Résolu', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Rouvrir le ticket' })).toHaveCount(0)
  await agent.getByRole('button', { name: 'Rouvrir le ticket' }).click()
  await expect(agent.getByText('Ouvert', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Retour aux tickets' }).click()
  await page.getByRole('link', { name: new RegExp(title) }).click()
  await expect(page.getByText(reply, { exact: true })).toBeVisible()
  await expect(page.getByText('Ouvert', { exact: true })).toBeVisible()
})
