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
    <label className="theme-picker">
      <span className="max-sm:sr-only">Thème</span>
      <select value={preference} onChange={(event) => choose(event.target.value)}>
        <option value="system">Système</option>
        <option value="light">Clair</option>
        <option value="dark">Sombre</option>
      </select>
    </label>
  )
}
