import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/app/queryClient'
import { Feedback } from '@/components/ui/feedback'
import { ThemePicker } from '@/components/theme-picker'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import { Dialog } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@/components/ui/button'
import { env } from '@/config/env'
import plan from '../docs/TASKS.md?raw'
import { parseRoadmap } from '@/roadmap'
import './style.css'

document.title = `Plan de développement · ${env.appName}`

const files = import.meta.glob<string>('../docs/specs/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const phases = parseRoadmap(
  plan,
  Object.fromEntries(
    Object.entries(files).map(([path, text]) => [path.replace('../docs/', ''), text]),
  ),
)
const tasks = phases.flatMap((phase) => phase.tasks)
const completed = tasks.filter((task) => task.done).length

function ProgressDialog() {
  return (
    <Dialog
      trigger={<Button variant="secondary">Avancement</Button>}
      title="Avancement"
      description={completed + ' tâches terminées sur ' + tasks.length}
    >
      <Table caption="Avancement par phase">
        <thead>
          <tr>
            <th scope="col">Phase</th>
            <th scope="col">Tâches</th>
            <th scope="col">État</th>
          </tr>
        </thead>
        <tbody>
          {phases.map((phase) => {
            const count = phase.tasks.filter((task) => task.done).length
            return (
              <tr key={phase.number}>
                <td>{phase.title}</td>
                <td className="whitespace-nowrap tabular-nums">
                  {count} / {phase.tasks.length}
                </td>
                <td>
                  {count === phase.tasks.length ? (
                    <Badge tone="success">Terminée</Badge>
                  ) : count ? (
                    <Badge tone="info">En cours</Badge>
                  ) : (
                    <Badge>À faire</Badge>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </Table>
    </Dialog>
  )
}

function App() {
  const [notice, setNotice] = useState('')
  const criteriaButton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  function toggleCriteria(open: boolean) {
    panel.current?.querySelectorAll('details').forEach((detail) => {
      detail.open = open
    })
    setNotice(open ? 'Tous les critères ont été dépliés.' : 'Tous les critères ont été repliés.')
  }
  const [index, select] = useState(0)
  const phase = phases[index]
  return (
    <>
      <header>
        <div>
          <span className="logo shrink-0" aria-hidden="true">
            ✓
          </span>
          <span className="truncate" title={env.appName}>
            {env.appName}
          </span>
          <ThemePicker />
        </div>
      </header>
      <main>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1>Plan de développement</h1>
            <p>
              {phases.length} phases · {tasks.length} tâches · {completed} sur {tasks.length}{' '}
              terminées
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ProgressDialog />
            <DropdownMenu
              trigger={
                <Button ref={criteriaButton}>
                  Critères <span aria-hidden="true">▾</span>
                </Button>
              }
            >
              <DropdownMenuItem onSelect={() => toggleCriteria(true)}>
                Tout déplier
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toggleCriteria(false)}>
                Tout replier
              </DropdownMenuItem>
            </DropdownMenu>
          </div>
        </div>
        <div className="layout">
          <nav aria-label="Phases">
            {phases.map((item, i) => (
              <Button
                type="button"
                variant="ghost"
                className="h-auto cursor-pointer justify-start gap-4 rounded-[10px] p-3 text-left text-[length:var(--text-control)] font-medium text-muted-foreground focus-visible:ring-inset aria-pressed:bg-secondary aria-pressed:text-secondary-foreground max-[801px]:gap-2"
                key={item.number}
                aria-pressed={index === i}
                onClick={() => {
                  setNotice('')
                  select(i)
                }}
              >
                <small>{item.number}</small>
                {item.title}
              </Button>
            ))}
          </nav>
          <Card ref={panel} className="overflow-hidden" key={index} aria-label={phase.title}>
            <div className="banner">
              <small>
                PHASE {phase.number} / {phases.length}
              </small>
              <h2>{phase.title}</h2>
              <p>{phase.goal}</p>
            </div>
            <Feedback
              {...(notice
                ? {
                    state: 'notification',
                    message: notice,
                    onDismiss: () => {
                      setNotice('')
                      criteriaButton.current?.focus()
                    },
                  }
                : { state: 'idle' })}
            />
            {phase.tasks.map((task) => (
              <details key={task.id}>
                <summary>
                  <span
                    className={task.done ? 'done' : 'pending'}
                    aria-label={task.done ? 'Terminée' : 'À faire'}
                    role="img"
                  >
                    {task.done && '✓'}
                  </span>
                  <span>
                    <small>{task.id}</small>
                    {task.name}
                  </span>
                  <span aria-hidden="true" className="plus">
                    +
                  </span>
                </summary>
                <p>{task.criterion}</p>
              </details>
            ))}
          </Card>
        </div>
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={createQueryClient()}>
    <App />
  </QueryClientProvider>,
)
