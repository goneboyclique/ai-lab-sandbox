import { parseTasks, type Task } from './tasks'

export const STORAGE_KEY = 'task-tracker:tasks'

export type TaskStorage = Pick<Storage, 'getItem' | 'setItem'>

export type LoadResult = { ok: true; tasks: Task[] } | { ok: false }

export function getBrowserStorage(): TaskStorage | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

/** Reads saved tasks. A missing entry is an empty list; unreadable data is a failure. */
export function loadTasks(storage: TaskStorage | undefined): LoadResult {
  if (!storage) return { ok: false }
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (raw === null) return { ok: true, tasks: [] }
    const tasks = parseTasks(JSON.parse(raw))
    return tasks ? { ok: true, tasks } : { ok: false }
  } catch {
    return { ok: false }
  }
}

/** Writes tasks and reports whether the write succeeded. */
export function saveTasks(tasks: readonly Task[], storage: TaskStorage | undefined): boolean {
  if (!storage) return false
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(tasks))
    return true
  } catch {
    return false
  }
}
