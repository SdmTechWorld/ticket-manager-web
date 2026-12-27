import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type Control =
  | ({
      as?: 'input'
      type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url'
      children?: never
    } & ComponentProps<'input'>)
  | ({ as: 'textarea' } & ComponentProps<'textarea'>)
  | ({ as: 'select' } & ComponentProps<'select'>)

type FieldProps = Control & {
  label: string
  hint?: string
  error?: string
  wrapperClassName?: string
  labelClassName?: string
}

export function FormField({
  label,
  hint,
  error,
  wrapperClassName,
  labelClassName,
  id,
  className,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...control
}: FieldProps) {
  const generated = useId()
  const fieldId = id || generated
  const hintId = fieldId + '-hint'
  const errorId = fieldId + '-error'
  const attributes = {
    id: fieldId,
    'aria-invalid': error ? true : invalid,
    'aria-describedby':
      [describedBy, hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined,
    className: cn(
      'w-full min-w-0 min-h-11 rounded-lg border border-input bg-card px-3 py-2 text-foreground placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-accent disabled:text-muted-foreground aria-invalid:border-destructive',
      control.as === 'textarea' && 'min-h-28 resize-y',
      control.as === 'select' && 'cursor-pointer',
      className,
    ),
  }

  function renderControl() {
    if (control.as === 'select') {
      const { as: Tag, ...props } = control
      return <Tag {...props} {...attributes} />
    }
    if (control.as === 'textarea') {
      const { as: Tag, ...props } = control
      return <Tag {...props} {...attributes} />
    }
    const { as: Tag = 'input', ...props } = control
    return <Tag {...props} {...attributes} />
  }

  return (
    <div className={cn('grid min-w-0 gap-2 wrap-anywhere', wrapperClassName)}>
      <label htmlFor={fieldId} className={cn('text-sm font-semibold', labelClassName)}>
        {label}
        {control.required && <span aria-hidden="true"> *</span>}
      </label>
      {renderControl()}
      {hint && (
        <span id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </span>
      )}
      {error && (
        <span role="alert" id={errorId} className="text-sm text-destructive">
          {error}
        </span>
      )}
    </div>
  )
}
