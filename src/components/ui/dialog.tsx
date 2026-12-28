import * as Modal from '@radix-ui/react-dialog'
import type { ComponentProps, ReactElement } from 'react'
import { Button } from './button'

type DialogProps = ComponentProps<typeof Modal.Root> & {
  trigger: ReactElement
  closeDisabled?: boolean
  title: string
  description: string
}

export function Dialog({
  trigger,
  title,
  description,
  children,
  closeDisabled,
  ...props
}: DialogProps) {
  return (
    <Modal.Root {...props}>
      <Modal.Trigger asChild>{trigger}</Modal.Trigger>
      <Modal.Portal>
        <Modal.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Modal.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[min(36rem,92vw)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl border border-border bg-card p-4 text-foreground shadow-xl sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <Modal.Title className="min-w-0 text-xl font-bold wrap-anywhere">{title}</Modal.Title>
            <Modal.Close asChild>
              <Button type="button" disabled={closeDisabled} variant="secondary">
                Fermer
              </Button>
            </Modal.Close>
          </div>
          <Modal.Description>{description}</Modal.Description>
          <div className="overflow-auto p-1">{children}</div>
        </Modal.Content>
      </Modal.Portal>
    </Modal.Root>
  )
}
