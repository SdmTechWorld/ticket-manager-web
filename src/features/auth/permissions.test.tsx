import { focusManager, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, expect, test } from 'vitest'
import { getSessionUserId, setAccessToken } from '@/api/client'
import { queryKeys } from '@/api/queryKeys'
import { AppRoutes } from '@/app/AppRoutes'
import { createQueryClient } from '@/app/queryClient'
import { env } from '@/config/env'
import { server } from '@/test/server'
import { SessionProvider } from './SessionProvider'
import { loadSession, type Profile } from './session'

afterEach(() => {
  cleanup()
  focusManager.setFocused(undefined)
  setAccessToken(null)
})

test.each([
  ['ADMIN', 'AGENT', '/admin/users', '/users', '/dashboard'],
  ['ADMIN', 'CUSTOMER', '/admin/users', '/users', '/tickets'],
  ['AGENT', 'CUSTOMER', '/dashboard', '/dashboard/stats', '/tickets'],
] as const)(
  'révoque les droits de %s devenu %s sur %s avec le même JWT',
  async (initial, next, path, endpoint, home) => {
    const id = crypto.randomUUID()
    const token = [
      crypto.randomUUID(),
      btoa(JSON.stringify({ sub: id })),
      crypto.randomUUID(),
    ].join('.')
    const client = createQueryClient()
    const keys = queryKeys(id)
    const ticket = {
      id: crypto.randomUUID(),
      title: 'Ticket confidentiel',
      createdBy: crypto.randomUUID(),
    }
    let role: Profile['role'] = initial
    let checks = 0
    let profiles = 0
    const authenticated: boolean[] = []
    function record(request: Request) {
      authenticated.push(request.headers.get('Authorization') === 'Bearer ' + token)
    }
    server.use(
      http.get(env.apiBasePath + '/auth/me', ({ request }) => {
        record(request)
        profiles++
        return HttpResponse.json({ id, name: 'Camille', email: 'camille@example.org', role })
      }),
      http.get(env.apiBasePath + endpoint, ({ request }) => {
        record(request)
        checks++
        if (role !== initial) return new HttpResponse(null, { status: 403 })
        return HttpResponse.json(
          path === '/dashboard'
            ? { total: 42 }
            : { items: [{ id: ticket.createdBy, name: 'Compte confidentiel' }] },
        )
      }),
      http.get(env.apiBasePath + '/tickets', ({ request }) => {
        record(request)
        return HttpResponse.json({
          items: role === initial ? [ticket] : [{ id: crypto.randomUUID(), title: 'Mon ticket' }],
        })
      }),
    )
    await loadSession(client, token, new AbortController().signal)
    client.setQueryData(keys.tickets(), { items: [ticket] })
    client.setQueryData(keys.ticketView(ticket.id), ticket)
    client.setQueryData(keys.comments(ticket.id), { items: [{ content: 'Message confidentiel' }] })
    if (initial === 'ADMIN')
      client.setQueryData(keys.users({ page: 2 }), { items: [{ name: 'Compte confidentiel' }] })
    const router = createMemoryRouter([{ path: '*', element: <AppRoutes /> }], {
      initialEntries: [path],
    })
    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <RouterProvider router={router} />
        </SessionProvider>
      </QueryClientProvider>,
    )
    expect(await screen.findByText(/confidentiel/, {}, { timeout: 4000 })).toBeVisible()
    act(() => {
      focusManager.setFocused(false)
      role = next
      focusManager.setFocused(true)
    })
    await screen.findByRole('heading', { name: 'Accès interdit' })
    await waitFor(() => expect(client.getQueryData(keys.me)).toMatchObject({ id, role: next }))
    expect(router.state.location.pathname).toBe('/403')
    expect(screen.queryByText(/confidentiel/)).toBeNull()
    await waitFor(() =>
      expect(
        client
          .getQueryCache()
          .findAll({ queryKey: keys.root })
          .map((q) => q.queryKey),
      ).toEqual([keys.me]),
    )
    expect(getSessionUserId()).toBe(id)
    const back = screen.getByRole('link', { name: 'Retour à mon espace' })
    expect(back).toHaveAttribute('href', home)
    if (next === 'CUSTOMER') {
      await userEvent.setup().click(back)
      expect(await screen.findByText('Mon ticket')).toBeVisible()
      expect(screen.queryByText(ticket.title)).toBeNull()
    }
    await act(async () => {
      await router.navigate(path)
    })
    await waitFor(() => expect(router.state.location.pathname).toBe('/403'))
    expect(checks).toBe(2)
    expect(profiles).toBe(2)
    expect(authenticated.every(Boolean)).toBe(true)
  },
)
