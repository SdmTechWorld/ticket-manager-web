import { LogoutButton } from '@/features/auth/LogoutButton'
import { AppRoutes } from '@/app/AppRoutes'
import { SessionProvider } from '@/features/auth/SessionProvider'
import { Suspense } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/app/queryClient'
import { ThemePicker } from '@/components/theme-picker'
import { createRoot } from 'react-dom/client'
import { env } from '@/config/env'
import './style.css'
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={createQueryClient()}>
    <SessionProvider>
      <BrowserRouter>
        <header>
          <div>
            <span className="logo shrink-0" aria-hidden="true">
              ✓
            </span>
            <span className="truncate" title={env.appName}>
              {env.appName}
            </span>
            <ThemePicker />
            <LogoutButton />
          </div>
        </header>
        <Suspense fallback={<main role="status">Chargement…</main>}>
          <AppRoutes />
        </Suspense>
      </BrowserRouter>
    </SessionProvider>
  </QueryClientProvider>,
)
