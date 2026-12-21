import { computed, ref } from 'vue'
import { getBrowserStorage, loadTasks, saveTasks, type TaskStorage } from '../lib/storage'
import { createId, normalizeTitle, type Task } from '../lib/tasks'

export type LoadStatus = 'loading' | 'ready' | 'loadError'

export function useTasks(storage: TaskStorage | undefined = getBrowserStorage()) {
  const tasks = ref<Task[]>([])
  const status = ref<LoadStatus>('loading')
  const saveFailed = ref(false)
  const canMutate = computed(() => status.value === 'ready')

  function load(): void {
    status.value = 'loading'
    const result = loadTasks(storage)
    if (result.ok) {
      tasks.value = result.tasks
      status.value = 'ready'
    } else {
      status.value = 'loadError'
    }
  }

  function persist(): void {
    saveFailed.value = !saveTasks(tasks.value, storage)
  }

  function add(rawTitle: string): Task | null {
    if (!canMutate.value) return null
    const title = normalizeTitle(rawTitle)
    if (title === null) return null
    const task: Task = { id: createId(), title, completed: false }
    tasks.value = [...tasks.value, task]
    persist()
    return task
  }

  function toggle(id: string): Task | null {
    if (!canMutate.value) return null
    const current = tasks.value.find((task) => task.id === id)
    if (!current) return null
    const updated: Task = { ...current, completed: !current.completed }
    tasks.value = tasks.value.map((task) => (task.id === id ? updated : task))
    persist()
    return updated
  }

  function remove(id: string): Task | null {
    if (!canMutate.value) return null
    const removed = tasks.value.find((task) => task.id === id) ?? null
    if (!removed) return null
    tasks.value = tasks.value.filter((task) => task.id !== id)
    persist()
    return removed
  }

  function retrySave(): void {
    persist()
  }

  return { tasks, status, saveFailed, canMutate, load, add, toggle, remove, retrySave }
}
