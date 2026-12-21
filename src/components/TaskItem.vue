<script setup lang="ts">
import { computed } from 'vue'
import type { Task } from '../lib/tasks'

const props = defineProps<{ task: Task; disabled?: boolean }>()
const emit = defineEmits<{ toggle: [id: string]; delete: [id: string] }>()

const checkboxId = computed(() => `task-${props.task.id}`)
</script>

<template>
  <li class="task-row" :data-task-id="task.id">
    <label class="checkbox-field" :for="checkboxId">
      <input
        :id="checkboxId"
        class="checkbox-field__input"
        type="checkbox"
        :checked="task.completed"
        :disabled="disabled"
        @change="emit('toggle', task.id)"
      />
      <span class="checkbox-field__label">{{ task.title }}</span>
    </label>
    <button
      type="button"
      class="sds-button sds-button--subtle sds-button--small"
      :aria-label="`Delete ${task.title}`"
      :disabled="disabled"
      @click="emit('delete', task.id)"
    >
      Delete
    </button>
  </li>
</template>
