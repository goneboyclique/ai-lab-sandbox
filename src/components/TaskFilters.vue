<script setup lang="ts">
import { ref } from 'vue'
import { FILTERS, type Filter } from '../lib/tasks'

const model = defineModel<Filter>({ required: true })
const root = ref<HTMLDivElement | null>(null)

function focusSelected(): void {
  root.value?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
}

defineExpose({ focusSelected })
</script>

<template>
  <div ref="root" class="filters" role="group" aria-label="Filter tasks">
    <button
      v-for="option in FILTERS"
      :key="option.value"
      type="button"
      class="tab"
      :class="{ 'tab--active': model === option.value }"
      :aria-pressed="String(model === option.value)"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>
