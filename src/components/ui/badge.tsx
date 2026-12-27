import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const tones = {
  neutral: 'bg-accent text-accent-foreground',
  info: 'bg-secondary text-secondary-foreground',
  success: 'bg-accent text-success-ink',
  warning: 'bg-accent text-warning-ink',
  danger: 'bg-accent text-destructive',
}

type BadgeProps = ComponentProps<'span'> & { tone?: keyof typeof tones; children: string }

export function Badge({ tone = 'neutral', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap',
        tones[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
