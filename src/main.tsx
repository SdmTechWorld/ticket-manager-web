import { SessionProvider } from '@/features/auth/SessionProvider'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { LoginPage } from '@/features/auth/LoginPage'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/app/queryClient'
import { ThemePicker } from '@/components/theme-picker'
import { createRoot } from 'react-dom/client'
import { env } from '@/config/env'
import './style.css'
const Roadmap = lazy(() => import('./Roadmap'))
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
          </div>
        </header>
        <Suspense fallback={<main role="status">Chargement…</main>}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="*" element={<Roadmap />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </SessionProvider>
  </QueryClientProvider>,
)
