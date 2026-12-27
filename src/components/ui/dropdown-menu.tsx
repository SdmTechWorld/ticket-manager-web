import * as Menu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '@/lib/utils'

export function DropdownMenu({
  trigger,
  children,
  ...props
}: ComponentProps<typeof Menu.Root> & { trigger: ReactElement }) {
  return (
    <Menu.Root {...props}>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] max-w-[var(--radix-dropdown-menu-content-available-width)] overflow-auto rounded-xl border border-border bg-card p-1 text-foreground shadow-lg"
        >
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof Menu.Item>) {
  return (
    <Menu.Item
      className={cn(
        'cursor-pointer rounded-lg px-3 py-2 text-sm outline-none data-highlighted:bg-secondary data-highlighted:text-secondary-foreground data-highlighted:ring-2 data-highlighted:ring-ring data-disabled:pointer-events-none data-disabled:text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}
