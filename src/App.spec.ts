import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import App from './App.vue'
import { STORAGE_KEY } from './lib/storage'
import type { Task } from './lib/tasks'

let wrapper: VueWrapper | undefined

function mountApp(): VueWrapper {
  wrapper = mount(App, { attachTo: document.body })
  return wrapper
}

async function addTask(app: VueWrapper, title: string): Promise<void> {
  await app.find('#new-task').setValue(title)
  await app.find('form').trigger('submit')
  await flushPromises()
}

function titles(app: VueWrapper): string[] {
  return app.findAll('.checkbox-field__label').map((el) => el.text())
}

function stored(): Task[] {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Task[]
}

function seed(tasks: Task[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
}

async function selectFilter(app: VueWrapper, label: string): Promise<void> {
  const button = app.findAll('.tab').find((b) => b.text() === label)
  await button!.trigger('click')
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.restoreAllMocks()
})

describe('App', () => {
  it('shows the first-use empty state', () => {
    const app = mountApp()
    expect(app.text()).toContain('No tasks yet')
    expect(app.text()).toContain('Add your first task above.')
    expect(app.text()).toContain('Saved on this device')
    expect(app.find('[aria-pressed="true"]').text()).toBe('All')
  })

  it('adds a trimmed task, clears the draft, keeps focus and persists', async () => {
    const app = mountApp()
    await addTask(app, '  Plan the week  ')

    expect(titles(app)).toEqual(['Plan the week'])
    expect((app.find('#new-task').element as HTMLInputElement).value).toBe('')
    expect(document.activeElement).toBe(app.find('#new-task').element)
    expect(app.text()).toContain('1 active · 0 completed')
    expect(stored()).toMatchObject([{ title: 'Plan the week', completed: false }])
    expect(app.find('[role="status"]').text()).toBe('Added “Plan the week”.')
  })

  it('allows duplicate titles as separate tasks in creation order', async () => {
    const app = mountApp()
    await addTask(app, 'Read')
    await addTask(app, 'Write')
    await addTask(app, 'Read')
    expect(titles(app)).toEqual(['Read', 'Write', 'Read'])
  })

  it('rejects blank titles with an associated error and keeps the draft', async () => {
    const app = mountApp()
    await addTask(app, '   ')

    const input = app.find('#new-task')
    expect(titles(app)).toEqual([])
    expect(app.find('#new-task-error').text()).toBe('Enter a task title.')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe('new-task-error')
    expect((input.element as HTMLInputElement).value).toBe('   ')
    expect(document.activeElement).toBe(input.element)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()

    await addTask(app, 'Valid')
    expect(app.find('#new-task-error').exists()).toBe(false)
    expect(input.attributes('aria-invalid')).toBeUndefined()
  })

  it('completes and reopens only the selected task, and filters without reordering', async () => {
    seed([
      { id: 'a', title: 'Plan the week', completed: false },
      { id: 'b', title: 'Read the brief', completed: false },
    ])
    const app = mountApp()

    await app.find('#task-b').setValue(true)
    expect(stored().map((t) => t.completed)).toEqual([false, true])
    expect(app.text()).toContain('1 active · 1 completed')

    await selectFilter(app, 'Active')
    expect(titles(app)).toEqual(['Plan the week'])
    await selectFilter(app, 'Completed')
    expect(titles(app)).toEqual(['Read the brief'])
    await selectFilter(app, 'All')
    expect(titles(app)).toEqual(['Plan the week', 'Read the brief'])

    await app.find('#task-b').setValue(false)
    expect(stored().map((t) => t.completed)).toEqual([false, false])
  })

  it('moves focus to the next row when a task leaves the current filter', async () => {
    seed([
      { id: 'a', title: 'One', completed: false },
      { id: 'b', title: 'Two', completed: false },
      { id: 'c', title: 'Three', completed: false },
    ])
    const app = mountApp()
    await selectFilter(app, 'Active')

    await app.find('#task-b').setValue(true)
    await flushPromises()
    expect(titles(app)).toEqual(['One', 'Three'])
    expect(document.activeElement).toBe(app.find('#task-c').element)

    await app.find('#task-c').setValue(true)
    await flushPromises()
    expect(document.activeElement).toBe(app.find('#task-a').element)

    await app.find('#task-a').setValue(true)
    await flushPromises()
    expect(app.text()).toContain('No active tasks')
    expect(document.activeElement?.textContent?.trim()).toBe('Active')
  })

  it('deletes only the selected task and updates counts', async () => {
    seed([
      { id: 'a', title: 'Plan the week', completed: false },
      { id: 'b', title: 'Read the brief', completed: true },
    ])
    const app = mountApp()

    await app.find('[aria-label="Delete Plan the week"]').trigger('click')
    await flushPromises()
    await nextTick()
    expect(titles(app)).toEqual(['Read the brief'])
    expect(stored().map((t) => t.id)).toEqual(['b'])
    expect(app.text()).toContain('0 active · 1 completed')
    expect(document.activeElement).toBe(app.find('#task-b').element)
    expect(app.find('[role="status"]').text()).toBe('Deleted “Plan the week”.')
  })

  it('announces that a task added under Completed is available under Active or All', async () => {
    const app = mountApp()
    await selectFilter(app, 'Completed')
    await addTask(app, 'New one')
    expect(app.find('[aria-pressed="true"]').text()).toBe('Completed')
    expect(app.text()).toContain('No completed tasks')
    expect(app.find('[role="status"]').text()).toContain('available under Active or All')
  })

  it('keeps work in memory and offers a retry when saving fails', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const app = mountApp()
    await addTask(app, 'Unsaved task')

    expect(titles(app)).toEqual(['Unsaved task'])
    expect(app.text()).toContain('Changes could not be saved. Keep this page open.')
    expect(app.text()).not.toContain('Saved on this device')

    setItem.mockRestore()
    const retry = app.findAll('button').find((b) => b.text() === 'Retry saving')
    await retry!.trigger('click')
    expect(app.text()).not.toContain('Changes could not be saved')
    expect(app.text()).toContain('Saved on this device')
    expect(stored().map((t) => t.title)).toEqual(['Unsaved task'])
  })

  it('does not overwrite unreadable saved data and blocks changes', async () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const app = mountApp()

    expect(app.text()).toContain('Saved tasks could not be loaded.')
    expect(app.text()).not.toContain('Saved on this device')
    expect(app.text()).not.toContain('No tasks yet')
    expect(app.find('#new-task').attributes('disabled')).toBeDefined()
    expect(app.find('button[type="submit"]').attributes('disabled')).toBeDefined()

    await app.find('form').trigger('submit')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{not json')

    seed([{ id: 'a', title: 'Recovered', completed: false }])
    const retry = app.findAll('button').find((b) => b.text() === 'Retry loading')
    await retry!.trigger('click')
    expect(titles(app)).toEqual(['Recovered'])
    expect(app.find('#new-task').attributes('disabled')).toBeUndefined()
  })
})
