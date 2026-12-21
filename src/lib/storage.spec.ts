import { describe, expect, it } from 'vitest'
import { loadTasks, saveTasks, STORAGE_KEY, type TaskStorage } from './storage'
import type { Task } from './tasks'

function memoryStorage(initial: Record<string, string> = {}): TaskStorage & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => (key in data ? data[key]! : null),
    setItem: (key, value) => {
      data[key] = value
    },
  }
}

const tasks: Task[] = [{ id: '1', title: 'Plan the week', completed: true }]

describe('loadTasks', () => {
  it('treats a missing entry as an empty list', () => {
    expect(loadTasks(memoryStorage())).toEqual({ ok: true, tasks: [] })
  })

  it('restores saved tasks', () => {
    const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(tasks) })
    expect(loadTasks(storage)).toEqual({ ok: true, tasks })
  })

  it('fails on unparsable or invalid data', () => {
    expect(loadTasks(memoryStorage({ [STORAGE_KEY]: '{not json' }))).toEqual({ ok: false })
    expect(loadTasks(memoryStorage({ [STORAGE_KEY]: '{"a":1}' }))).toEqual({ ok: false })
  })

  it('fails when storage is unavailable or throws', () => {
    expect(loadTasks(undefined)).toEqual({ ok: false })
    const throwing: TaskStorage = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {},
    }
    expect(loadTasks(throwing)).toEqual({ ok: false })
  })
})

describe('saveTasks', () => {
  it('writes tasks as JSON', () => {
    const storage = memoryStorage()
    expect(saveTasks(tasks, storage)).toBe(true)
    expect(JSON.parse(storage.data[STORAGE_KEY]!)).toEqual(tasks)
  })

  it('reports failed writes', () => {
    const throwing: TaskStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    expect(saveTasks(tasks, throwing)).toBe(false)
    expect(saveTasks(tasks, undefined)).toBe(false)
  })
})
