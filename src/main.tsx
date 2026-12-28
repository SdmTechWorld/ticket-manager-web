import { AppLayout } from '@/app/AppLayout'
import { AppRoutes } from '@/app/AppRoutes'
import { SessionProvider } from '@/features/auth/SessionProvider'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/app/queryClient'
import { createRoot } from 'react-dom/client'
import './style.css'
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={createQueryClient()}>
    <SessionProvider>
      <BrowserRouter>
        <AppLayout>
          <AppRoutes />
        </AppLayout>
      </BrowserRouter>
    </SessionProvider>
  </QueryClientProvider>,
)
