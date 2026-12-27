import axios from 'axios'

const messages: Record<number, string> = {
  400: 'Vérifiez les informations saisies.',
  401: 'Session absente ou expirée. Connectez-vous.',
  403: 'Vous n’avez pas accès à cette ressource.',
  404: 'Ressource introuvable.',
  409: 'Les données sont en conflit. Vérifiez vos modifications.',
}

export type ApiError = {
  status: number | null
  message: string
  fieldErrors: ReadonlyMap<string, readonly string[]>
}

function validationErrors(data: unknown) {
  const fields = new Map<string, string[]>()
  if (!data || typeof data !== 'object' || !('errors' in data) || !Array.isArray(data.errors)) {
    return fields
  }
  for (const entry of data.errors) {
    if (typeof entry?.field !== 'string' || typeof entry.message !== 'string') continue
    const field = entry.field.trim()
    const message = entry.message.trim()
    if (!field || !message) continue
    const previous = fields.get(field)
    if (previous) previous.push(message)
    else fields.set(field, [message])
  }
  return fields
}

// Une annulation volontaire ne doit pas déclencher d’alerte.
export function normalizeApiError(error: unknown): ApiError | null {
  if (axios.isCancel(error)) return null
  const fallback = 'Une erreur est survenue. Réessayez plus tard.'
  const response = axios.isAxiosError<unknown>(error) ? error.response : undefined
  if (!response) {
    const network =
      axios.isAxiosError(error) &&
      (error.request || ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error.code ?? ''))
    return {
      status: null,
      message: network
        ? 'Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.'
        : fallback,
      fieldErrors: new Map(),
    }
  }
  const { status, data } = response
  return {
    status,
    message: messages[status] ?? fallback,
    fieldErrors: status === 400 ? validationErrors(data) : new Map(),
  }
}
