import { expect, test, type Page } from '@playwright/test'

const STORAGE_KEY = 'task-tracker:tasks'

async function addTask(page: Page, title: string, via: 'button' | 'enter' = 'button'): Promise<void> {
  const input = page.getByLabel('New task')
  await input.fill(title)
  if (via === 'enter') await input.press('Enter')
  else await page.getByRole('button', { name: 'Add task' }).click()
}

function taskList(page: Page) {
  return page.getByRole('list', { name: 'Tasks' })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('adds tasks with Add task and Enter, and rejects blank titles', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'No tasks yet' })).toBeVisible()

  await addTask(page, 'Plan the week', 'button')
  await addTask(page, '  Read the brief  ', 'enter')
  await expect(taskList(page).getByRole('listitem')).toHaveCount(2)
  await expect(page.getByRole('checkbox', { name: 'Read the brief' })).toBeVisible()
  await expect(page.getByLabel('New task')).toBeFocused()
  await expect(page.getByLabel('New task')).toHaveValue('')
  await expect(page.getByText('2 active · 0 completed')).toBeVisible()

  await addTask(page, '   ', 'enter')
  await expect(page.getByText('Enter a task title.')).toBeVisible()
  await expect(page.getByLabel('New task')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('New task')).toBeFocused()
  await expect(taskList(page).getByRole('listitem')).toHaveCount(2)
})

test('completes, filters and deletes tasks', async ({ page }) => {
  await addTask(page, 'Plan the week')
  await addTask(page, 'Read the brief')
  await addTask(page, 'Set up workspace')

  await page.getByRole('checkbox', { name: 'Set up workspace' }).check()
  await expect(page.getByText('2 active · 1 completed')).toBeVisible()

  await page.getByRole('button', { name: 'Active', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Active', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(taskList(page).getByRole('checkbox')).toHaveCount(2)

  await page.getByRole('button', { name: 'Completed', exact: true }).click()
  await expect(taskList(page).getByRole('checkbox')).toHaveCount(1)
  await expect(page.getByRole('checkbox', { name: 'Set up workspace' })).toBeChecked()

  await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByRole('button', { name: 'Delete Read the brief' }).click()
  await expect(page.getByRole('checkbox', { name: 'Read the brief' })).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Set up workspace' })).toBeFocused()
  await expect(page.getByText('1 active · 1 completed')).toBeVisible()
})

test('persists titles, order and completion across reloads and resets the filter to All', async ({ page }) => {
  await addTask(page, 'First')
  await addTask(page, 'Second')
  await addTask(page, 'Third')
  await page.getByRole('checkbox', { name: 'Second' }).check()
  await page.getByRole('button', { name: 'Delete Third' }).click()
  await page.getByRole('button', { name: 'Completed', exact: true }).click()

  await page.reload()

  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(taskList(page).getByRole('checkbox')).toHaveCount(2)
  const labels = await taskList(page).locator('.checkbox-field__label').allTextContents()
  expect(labels).toEqual(['First', 'Second'])
  await expect(page.getByRole('checkbox', { name: 'First' })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Second' })).toBeChecked()
  await expect(page.getByText('Saved on this device')).toBeVisible()
})

test('supports keyboard-only add, filter, complete and delete', async ({ page }) => {
  await page.getByLabel('New task').focus()
  await page.keyboard.type('Keyboard task')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab') // Add task
  await page.keyboard.press('Tab') // All
  await page.keyboard.press('Tab') // Active
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Active', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Tab') // Completed
  await page.keyboard.press('Tab') // task checkbox
  await expect(page.getByRole('checkbox', { name: 'Keyboard task' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByText('No active tasks')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Active', exact: true })).toBeFocused()

  await page.getByRole('button', { name: 'All', exact: true }).press('Enter')
  await page.getByRole('button', { name: 'Delete Keyboard task' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('No tasks yet')).toBeVisible()
})

for (const width of [320, 390, 768, 1440]) {
  test(`has no horizontal scrolling at ${width}px with long titles`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await addTask(page, `A${'verylongwordwithoutspaces'.repeat(8)} and a long sentence that should wrap nicely`)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    await expect(page.getByRole('button', { name: /^Delete A/ })).toBeInViewport()

    const input = await page.getByLabel('New task').boundingBox()
    const button = await page.getByRole('button', { name: 'Add task' }).boundingBox()
    if (width < 600) expect(Math.round(button!.width)).toBe(Math.round(input!.width))
    else expect(button!.width).toBeLessThan(input!.width)
    if (width >= 768) expect(Math.round(input!.width)).toBe(688)
  })
}

test('keeps work in memory and retries when saving fails', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem
    const w = window as unknown as { __failWrites: boolean }
    w.__failWrites = true
    Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
      if (w.__failWrites) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return original.call(this, key, value)
    }
  })
  await page.goto('/')

  await addTask(page, 'Unsaved task')
  await expect(page.getByRole('alert')).toContainText('Changes could not be saved. Keep this page open.')
  await expect(page.getByText('Saved on this device')).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Unsaved task' })).toBeVisible()

  await page.evaluate(() => {
    ;(window as unknown as { __failWrites: boolean }).__failWrites = false
  })
  await page.getByRole('button', { name: 'Retry saving' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText('Saved on this device')).toBeVisible()
  const saved = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)
  expect(JSON.parse(saved!)).toMatchObject([{ title: 'Unsaved task', completed: false }])
})

test('does not overwrite unreadable saved data', async ({ page }) => {
  await page.evaluate((key) => localStorage.setItem(key, '{not json'), STORAGE_KEY)
  await page.reload()

  await expect(page.getByRole('alert')).toContainText('Saved tasks could not be loaded.')
  await expect(page.getByRole('button', { name: 'Retry loading' })).toBeVisible()
  await expect(page.getByLabel('New task')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Add task' })).toBeDisabled()
  const saved = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)
  expect(saved).toBe('{not json')
})
