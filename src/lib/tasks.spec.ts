import { describe, expect, it } from 'vitest'
import { countTasks, filterTasks, normalizeTitle, parseTasks, type Task } from './tasks'

const tasks: Task[] = [
  { id: '1', title: 'Plan the week', completed: false },
  { id: '2', title: 'Read the brief', completed: false },
  { id: '3', title: 'Set up workspace', completed: true },
]

describe('normalizeTitle', () => {
  it('trims outer whitespace', () => {
    expect(normalizeTitle('  Plan the week  ')).toBe('Plan the week')
  })

  it('rejects empty and whitespace-only titles', () => {
    expect(normalizeTitle('')).toBeNull()
    expect(normalizeTitle('   \t\n ')).toBeNull()
  })
})

describe('filterTasks', () => {
  it('returns matching subsets in stored order', () => {
    expect(filterTasks(tasks, 'all').map((t) => t.id)).toEqual(['1', '2', '3'])
    expect(filterTasks(tasks, 'active').map((t) => t.id)).toEqual(['1', '2'])
    expect(filterTasks(tasks, 'completed').map((t) => t.id)).toEqual(['3'])
  })
})

describe('countTasks', () => {
  it('summarizes all tasks', () => {
    expect(countTasks(tasks)).toEqual({ active: 2, completed: 1 })
    expect(countTasks([])).toEqual({ active: 0, completed: 0 })
  })
})

describe('parseTasks', () => {
  it('accepts a list of tasks', () => {
    expect(parseTasks(tasks)).toEqual(tasks)
  })

  it('rejects malformed data', () => {
    expect(parseTasks({})).toBeNull()
    expect(parseTasks([{ id: '1', title: 'x' }])).toBeNull()
    expect(parseTasks([{ id: '1', title: '  ', completed: false }])).toBeNull()
    expect(parseTasks([{ id: 1, title: 'x', completed: false }])).toBeNull()
  })
})
