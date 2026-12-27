import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Table({
  caption,
  children,
  className,
  ...props
}: ComponentProps<'table'> & { caption: string }) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="max-w-full overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
    >
      <table
        className={cn(
          'w-full text-left text-sm [&_th]:bg-accent [&_th]:font-semibold [&_th]:text-accent-foreground [&_th]:p-3 [&_td]:p-3 [&_tr]:border-b [&_tr]:border-border',
          className,
        )}
        {...props}
      >
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  )
}
