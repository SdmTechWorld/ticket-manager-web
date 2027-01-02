export function publicConfig(env: Record<string, string | undefined>) {
  const appName = env.VITE_APP_NAME?.trim() || 'Ticket Manager'
  const path = env.VITE_API_BASE_PATH?.trim() || '/api/v1'
  if (!/^\/api\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(path)) {
    throw new Error('VITE_API_BASE_PATH doit être un chemin local sous /api/, par exemple /api/v1')
  }
  return {
    sessionRenewal: env.VITE_SESSION_RENEWAL === 'true',
    appName,
    apiBasePath: path.replace(/\/$/, ''),
  }
}
