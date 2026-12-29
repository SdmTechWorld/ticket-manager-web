import type { PriorityRequest } from '@/api/generated/types.gen'

export type Priority = PriorityRequest['priority']
export const priorities: Record<Priority, string> = {
  LOW: 'Basse',
  MEDIUM: 'Moyenne',
  HIGH: 'Haute',
  CRITICAL: 'Critique',
}

export function isPriority(value: unknown): value is Priority {
  return typeof value === 'string' && Object.hasOwn(priorities, value)
}
