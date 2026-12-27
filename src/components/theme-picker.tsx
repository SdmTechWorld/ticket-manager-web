import { FormField } from '@/components/ui/form-field'
import { useLayoutEffect, useState } from 'react'

export function ThemePicker() {
  const [preference, setPreference] = useState(
    () => document.documentElement.dataset.theme ?? 'system',
  )

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = preference
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      root.classList.toggle(
        'dark',
        preference === 'dark' || (preference === 'system' && system.matches),
      )
    }
    apply()
    if (preference !== 'system') return undefined
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [preference])

  function choose(value: string) {
    setPreference(value)
    try {
      if (value === 'system') localStorage.removeItem('ticket-manager.theme')
      else localStorage.setItem('ticket-manager.theme', value)
    } catch {
      // Le choix reste actif pour cette page si le navigateur bloque le stockage.
    }
  }

  return (
    <FormField
      as="select"
      label="Thème"
      wrapperClassName="ml-auto flex shrink-0 items-center tracking-normal"
      labelClassName="text-muted-foreground max-sm:sr-only"
      className="w-auto border-0 bg-secondary px-2 text-sm font-semibold text-secondary-foreground"
      value={preference}
      onChange={(event) => choose(event.target.value)}
    >
      <option value="system">Système</option>
      <option value="light">Clair</option>
      <option value="dark">Sombre</option>
    </FormField>
  )
}
