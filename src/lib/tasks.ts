export interface Task {
  id: string
  title: string
  completed: boolean
}

export type Filter = 'all' | 'active' | 'completed'

export const FILTERS: ReadonlyArray<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
]

/** Trims outer whitespace; returns null when nothing is left. */
export function normalizeTitle(raw: string): string | null {
  const title = raw.trim()
  return title === '' ? null : title
}

let fallbackCounter = 0

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  fallbackCounter += 1
  return `task-${Date.now().toString(36)}-${fallbackCounter}`
}

export function filterTasks(tasks: readonly Task[], filter: Filter): Task[] {
  if (filter === 'active') return tasks.filter((task) => !task.completed)
  if (filter === 'completed') return tasks.filter((task) => task.completed)
  return [...tasks]
}

export function countTasks(tasks: readonly Task[]): { active: number; completed: number } {
  const completed = tasks.filter((task) => task.completed).length
  return { active: tasks.length - completed, completed }
}

function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === 'string' &&
    candidate.id !== '' &&
    typeof candidate.title === 'string' &&
    candidate.title.trim() !== '' &&
    typeof candidate.completed === 'boolean'
  )
}

/** Validates stored data. Returns null when it is not a list of tasks. */
export function parseTasks(value: unknown): Task[] | null {
  if (!Array.isArray(value) || !value.every(isTask)) return null
  return value.map(({ id, title, completed }) => ({ id, title, completed }))
}
