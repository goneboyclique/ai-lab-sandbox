<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import TaskFilters from './components/TaskFilters.vue'
import TaskItem from './components/TaskItem.vue'
import { useTasks } from './composables/useTasks'
import { countTasks, filterTasks, type Filter, type Task } from './lib/tasks'

const { tasks, status, saveFailed, canMutate, load, add, toggle, remove, retrySave } = useTasks()
// Restore before the first render so the list never flashes an empty state.
load()

const filter = ref<Filter>('all')
const draft = ref('')
const error = ref('')
const announcement = ref('')

const inputRef = ref<HTMLInputElement | null>(null)
const listRef = ref<HTMLUListElement | null>(null)
const filtersRef = ref<InstanceType<typeof TaskFilters> | null>(null)

const visibleTasks = computed(() => filterTasks(tasks.value, filter.value))
const counts = computed(() => countTasks(tasks.value))
const emptyTitle = computed(() => {
  if (tasks.value.length === 0) return 'No tasks yet'
  return filter.value === 'completed' ? 'No completed tasks' : 'No active tasks'
})

function announce(message: string): void {
  // Clear first so repeating the same message is announced again.
  announcement.value = ''
  void nextTick(() => {
    announcement.value = message
  })
}

function onSubmit(): void {
  if (!canMutate.value) return
  const task = add(draft.value)
  if (!task) {
    error.value = 'Enter a task title.'
    inputRef.value?.focus()
    return
  }
  draft.value = ''
  error.value = ''
  inputRef.value?.focus()
  announce(
    filter.value === 'completed'
      ? `Added “${task.title}”. It is available under Active or All.`
      : `Added “${task.title}”.`,
  )
}

function onInput(): void {
  if (error.value && draft.value.trim() !== '') error.value = ''
}

async function afterRowChange(id: string, previousIndex: number, message: string): Promise<void> {
  announce(message)
  await nextTick()
  if (visibleTasks.value.some((task) => task.id === id)) return
  const checkboxes = listRef.value?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
  const target = checkboxes?.[previousIndex] ?? checkboxes?.[previousIndex - 1]
  if (target) target.focus()
  else filtersRef.value?.focusSelected()
}

function indexOf(id: string): number {
  return visibleTasks.value.findIndex((task) => task.id === id)
}

function onToggle(id: string): void {
  const index = indexOf(id)
  const task: Task | null = toggle(id)
  if (!task) return
  void afterRowChange(id, index, `${task.completed ? 'Completed' : 'Reopened'} “${task.title}”.`)
}

function onDelete(id: string): void {
  const index = indexOf(id)
  const task = remove(id)
  if (!task) return
  void afterRowChange(id, index, `Deleted “${task.title}”.`)
}
</script>

<template>
  <main class="page">
    <h1 class="title">Task Tracker</h1>
    <p>Keep your next steps in focus.</p>

    <p v-if="status === 'loading'" class="meta">Loading tasks…</p>

    <div v-if="status === 'loadError'" class="alert" role="alert">
      <p>Saved tasks could not be loaded.</p>
      <button type="button" class="sds-button sds-button--secondary" @click="load">Retry loading</button>
    </div>

    <form class="composer" aria-label="Add a task" novalidate @submit.prevent="onSubmit">
      <div class="input-field" :class="{ 'input-field--error': error }">
        <label class="input-field__label" for="new-task">New task</label>
        <input
          id="new-task"
          ref="inputRef"
          v-model="draft"
          class="input-field__input"
          type="text"
          name="title"
          placeholder="What needs to be done?"
          autocomplete="off"
          :disabled="!canMutate"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? 'new-task-error' : undefined"
          @input="onInput"
        />
        <p v-if="error" id="new-task-error" class="input-field__error">{{ error }}</p>
      </div>
      <button type="submit" class="sds-button sds-button--primary composer__submit" :disabled="!canMutate">
        Add task
      </button>
    </form>

    <TaskFilters ref="filtersRef" v-model="filter" />

    <ul v-if="visibleTasks.length > 0" ref="listRef" class="task-list" aria-label="Tasks">
      <TaskItem
        v-for="task in visibleTasks"
        :key="task.id"
        :task="task"
        :disabled="!canMutate"
        @toggle="onToggle"
        @delete="onDelete"
      />
    </ul>
    <div v-else-if="status === 'ready'" class="empty">
      <h2 class="empty__title">{{ emptyTitle }}</h2>
      <p v-if="tasks.length === 0">Add your first task above.</p>
    </div>

    <p v-if="tasks.length > 0" class="meta">{{ counts.active }} active · {{ counts.completed }} completed</p>

    <div v-if="saveFailed" class="alert" role="alert">
      <p>Changes could not be saved. Keep this page open.</p>
      <button type="button" class="sds-button sds-button--secondary" @click="retrySave">Retry saving</button>
    </div>
    <p v-else-if="status === 'ready'" class="meta">Saved on this device</p>

    <p class="visually-hidden" role="status" aria-live="polite">{{ announcement }}</p>
  </main>
</template>
