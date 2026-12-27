import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'

type Props = {
  registration: UseFormRegisterReturn<'password'>
  error?: string
  readOnly: boolean
  autoComplete: 'current-password' | 'new-password'
  hint?: string
}

export function PasswordField({ registration, error, readOnly, autoComplete, hint }: Props) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <FormField
        label="Mot de passe"
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        hint={hint}
        required
        readOnly={readOnly}
        className="pr-12"
        {...registration}
        error={error}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-1 top-8 text-muted-foreground"
        aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  )
}
