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

async function revisitTicket(page: Page, path: string, status: string) {
  await page.bringToFront()
  await page.getByRole('link', { name: 'Retour aux tickets' }).click()
  const link = page.getByRole('link', { name: new RegExp(title) })
  await expect(link).toHaveAttribute('href', path)
  const row = page.getByRole('row').filter({ has: link })
  await expect(row.getByText('Créé par Vous')).toBeVisible()
  await expect(row.getByRole('cell', { name: 'Support', exact: true })).toBeVisible()
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) => res.request().method() === 'GET' && new URL(res.url()).pathname === '/api/v1' + path,
    ),
    link.click(),
  ])
  expect(response.status()).toBe(200)
  await expect(page).toHaveURL(path)
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByRole('article').getByText('Support', { exact: true })).toBeVisible()
  await expect(page.getByRole('article').getByText(status, { exact: true })).toBeVisible()
}

test('réponse agent, résolution et réouverture visibles par le client', async ({
  page,
  browser,
}) => {
  const path = await createTicket(page)
  const agent = await browser.newPage()
  await signIn(agent, path, true)
  await expect(agent.getByRole('article').getByText('Client', { exact: true })).toBeVisible()
  const selection = agent.getByLabel('Agent à affecter')
  await selection.selectOption({ label: 'Support' })
  await agent.getByRole('button', { name: 'Affecter', exact: true }).click()
  await expect(agent.getByRole('button', { name: 'Retirer l’agent' })).toBeVisible()
  await agent.getByRole('button', { name: 'Passer en cours' }).click()
  await expect(agent.getByText('En cours', { exact: true })).toBeVisible()
  const reply = 'Le réseau est de nouveau disponible.'
  await agent.getByLabel('Votre commentaire').fill(reply)
  await agent.getByRole('button', { name: 'Envoyer le commentaire' }).click()
  const ownComment = agent.getByRole('listitem').filter({ hasText: reply })
  await expect(ownComment.getByText(reply, { exact: true })).toBeVisible()
  await expect(ownComment.getByText('Vous', { exact: true })).toBeVisible()
  await agent.getByRole('button', { name: 'Marquer comme résolu' }).click()
  await expect(agent.getByText('Résolu', { exact: true })).toBeVisible()
  await revisitTicket(page, path, 'Résolu')
  await expect(page.getByRole('button', { name: 'Rouvrir le ticket' })).toHaveCount(0)
  await agent.bringToFront()
  await agent.getByRole('button', { name: 'Rouvrir le ticket' }).click()
  await expect(agent.getByText('Ouvert', { exact: true })).toBeVisible()
  await revisitTicket(page, path, 'Ouvert')
  const received = page.getByRole('listitem').filter({ hasText: reply })
  await expect(received.getByText(reply, { exact: true })).toBeVisible()
  await expect(received.getByText('Support', { exact: true })).toBeVisible()
})

test('restauration simultanée dans deux onglets et déconnexion partagée', async ({ page }) => {
  const path = await createTicket(page)
  const other = await page.context().newPage()
  await other.setViewportSize({ width: 360, height: 800 })
  await Promise.all([page.reload(), other.goto(path)])
  for (const tab of [page, other]) {
    await expect(tab.getByRole('heading', { name: title })).toBeVisible()
    await expect(tab).toHaveURL(path)
    expect(await tab.evaluate(() => document.cookie.includes('tm-refresh'))).toBe(false)
  }
  await page.bringToFront()
  await page.getByRole('button', { name: /Menu du compte/ }).click()
  const done = page.waitForResponse('**/auth/logout')
  await page.getByRole('menuitem', { name: 'Se déconnecter' }).click()
  expect((await done).status()).toBe(204)
  await expect(other).toHaveURL(/\/login$/)
  await other.goto(path)
  await expect(other).toHaveURL(/\/login$/)
  await expect(other.getByText(description)).toHaveCount(0)
})

test('rotation automatique avant échéance sans perdre le brouillon', async ({ page }) => {
  await page.clock.install()
  await signIn(page, '/tickets/new')
  const input = page.getByLabel('Titre')
  await input.fill(title)
  const rotated = page.waitForResponse('**/auth/refresh')
  const checked = page.waitForResponse('**/auth/me')
  await page.clock.fastForward(841000)
  expect((await rotated).status()).toBe(200)
  expect((await checked).status()).toBe(200)
  await expect(input).toHaveValue(title)
  await expect(page).toHaveURL('/tickets/new')
})
