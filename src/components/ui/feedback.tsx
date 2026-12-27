import { cn } from '@/lib/utils'
import { Button } from './button'

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('h-4 rounded-md bg-accent motion-safe:animate-pulse', className)}
    />
  )
}

type FeedbackProps =
  | { state: 'idle' }
  | { state: 'loading' | 'empty'; message: string }
  | { state: 'notification'; message: string; onDismiss: () => void }
  | { state: 'error'; message: string; onRetry: () => void }

export function Feedback(props: FeedbackProps) {
  const message = props.state === 'idle' ? '' : props.message
  const error = props.state === 'error'
  return (
    <div
      className={cn(
        props.state !== 'idle' &&
          'flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm wrap-anywhere',
        error && 'border-destructive',
      )}
    >
      <div className="min-w-0 flex-1 basis-48">
        <div role="status" aria-atomic="true">
          {!error && message}
        </div>
        <div role="alert" aria-atomic="true" className="font-semibold text-destructive">
          {error && message}
        </div>
      </div>
      {props.state === 'loading' && (
        <div className="grid w-full gap-3">
          <Skeleton />
          <Skeleton className="w-4/5" />
          <Skeleton className="w-1/2" />
        </div>
      )}
      {props.state === 'error' && (
        <Button type="button" onClick={props.onRetry}>
          Réessayer
        </Button>
      )}
      {props.state === 'notification' && (
        <Button type="button" variant="secondary" onClick={props.onDismiss}>
          Fermer
        </Button>
      )}
    </div>
  )
}
