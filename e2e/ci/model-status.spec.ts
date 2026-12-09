import { expect, test } from '@playwright/test'
import type { MlxStatus, MlxTranscriptionModelId } from '../../src/domain/types.ts'

const modelStatus = (): MlxStatus => ({
  available: true, helperAvailable: true, keepAliveMs: 60_000,
  installing: [], downloads: [], selectedGenerationModel: 'gemma4', selectedTranscriptionModel: 'whisper', activeModel: 'gemma4',
  models: [
    { id: 'gemma4', name: 'Gemma 4 E4B', purpose: 'generation', selected: true, installed: true, loaded: true, memory: { activeBytes: 3_210_000_000, cacheBytes: 420_000_000, peakResidentBytes: 3_760_000_000 }, downloadSizeBytes: 5_180_000_000, downloadSizeIsEstimate: true },
    { id: 'qwen35', name: 'Qwen 3.5 4B', purpose: 'generation', selected: false, installed: false, loaded: false, memory: null, downloadSizeBytes: 3_060_000_000, downloadSizeIsEstimate: true },
    { id: 'llama32', name: 'Llama 3.2 3B Instruct', purpose: 'generation', selected: false, installed: false, loaded: false, memory: null, downloadSizeBytes: 1_810_000_000, downloadSizeIsEstimate: true },
    { id: 'embeddinggemma', name: 'EmbeddingGemma', purpose: 'embeddings', selected: false, installed: true, loaded: true, memory: { activeBytes: 212_000_000, cacheBytes: 0, peakResidentBytes: 330_000_000 }, downloadSizeBytes: 212_000_000, downloadSizeIsEstimate: true },
    { id: 'whisper', name: 'Whisper Large v3 Turbo', purpose: 'transcription', selected: true, installed: true, loaded: false, memory: null, downloadSizeBytes: 1_610_000_000, downloadSizeIsEstimate: true },
    { id: 'whisperlarge', name: 'Whisper Large v3', purpose: 'transcription', selected: false, installed: false, loaded: false, memory: null, downloadSizeBytes: 3_100_000_000, downloadSizeIsEstimate: true },
  ],
})

async function shortenMlxPanel(page: import('@playwright/test').Page) {
  const panel = page.locator('.right-pane-status')
  const before = await panel.boundingBox()
  const handle = page.getByRole('separator', { name: 'Resize MLX panel' })
  const bounds = await handle.boundingBox()
  expect(before).not.toBeNull()
  expect(bounds).not.toBeNull()
  const x = bounds!.x + bounds!.width / 2
  const y = bounds!.y + bounds!.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 96, { steps: 8 })
  await page.mouse.up()
  const after = await panel.boundingBox()
  expect(after!.height).toBeLessThan(before!.height)
  await expect(handle).toHaveAttribute('aria-valuenow', String(Math.round(after!.height)))
}

test('toggles installed model blobs, follows automatic switches, and opens missing model settings', async ({ page }, testInfo) => {
  let status = modelStatus()
  const mutations: string[] = []
  await page.addInitScript(() => {
    localStorage.setItem('folio:model-setup-prompt-seen', '1')
    localStorage.setItem('folio:theme', 'dark')
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 950 })
  await page.route('**/api/mlx/status', (route) => route.fulfill({ json: status }))
  await page.route('**/api/mlx/models/*/*', (route) => {
    const [, id, action] = /\/models\/([^/]+)\/([^/]+)$/.exec(new URL(route.request().url()).pathname) ?? []
    mutations.push(`${id}/${action}`)
    status = { ...status, activeModel: action === 'load' ? id as MlxStatus['activeModel'] : null, models: status.models.map((model) => ({
      ...model, loaded: model.id === id ? action === 'load' : model.purpose === 'generation' || model.purpose === 'transcription' ? false : model.loaded,
      memory: model.id === id || model.purpose === 'generation' ? null : model.memory,
    })) }
    return route.fulfill({ json: status })
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Todo List', exact: true })).toBeVisible()
  const panel = page.getByRole('region', { name: 'MLX model management' })
  const grid = panel.getByRole('group', { name: 'Models, active first' })
  await expect(panel.locator('.mlx-model')).toHaveCount(3)
  const orderedNames = () => grid.locator('.mlx-model-heading strong').allTextContents()
  await expect.poll(orderedNames).toEqual(['Gemma 4 E4B', 'EmbeddingGemma', 'Whisper Turbo'])
  const gridSize = await grid.evaluate((element) => ({ height: element.clientHeight, content: element.scrollHeight, width: element.clientWidth, scrollWidth: element.scrollWidth }))
  expect(gridSize.height).toBeLessThanOrEqual(340)
  expect(gridSize.content).toBeGreaterThanOrEqual(gridSize.height)
  expect(gridSize.scrollWidth).toBeLessThanOrEqual(gridSize.width)
  await expect(panel.getByRole('button', { name: 'Stop Gemma 4 E4B' })).toHaveAttribute('aria-pressed', 'true')
  const darkGridScreenshot = testInfo.outputPath('folio-model-grid-dark.png')
  await panel.screenshot({ path: darkGridScreenshot })
  await testInfo.attach('model-grid-dark', { path: darkGridScreenshot, contentType: 'image/png' })
  const darkWorkspaceScreenshot = testInfo.outputPath('folio-model-workspace-dark.png')
  await page.screenshot({ path: darkWorkspaceScreenshot })
  await testInfo.attach('model-workspace-dark', { path: darkWorkspaceScreenshot, contentType: 'image/png' })
  await shortenMlxPanel(page)
  const constrainedGrid = await grid.evaluate((element) => ({ height: element.clientHeight, content: element.scrollHeight, width: element.clientWidth, scrollWidth: element.scrollWidth }))
  expect(constrainedGrid.height).toBeLessThanOrEqual(340)
  expect(constrainedGrid.content).toBeGreaterThan(constrainedGrid.height)
  expect(constrainedGrid.scrollWidth).toBeLessThanOrEqual(constrainedGrid.width)
  await grid.focus()
  await page.keyboard.press('End')
  await expect.poll(() => grid.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  await page.keyboard.press('Home')
  await expect.poll(() => grid.evaluate((element) => element.scrollTop)).toBe(0)
  const historySize = await page.locator('.right-pane-content').boundingBox()
  expect(historySize?.height).toBeGreaterThan(400)
  const running = panel.getByRole('button', { name: 'Stop Gemma 4 E4B' })
  const stopped = panel.getByRole('button', { name: 'Start Whisper Large v3 Turbo' })
  await expect(running).toHaveClass(/is-loaded/)
  await expect(stopped).toHaveClass(/is-stopped/)
  await expect(stopped.locator('.mlx-model-state')).toHaveText('■Stopped')
  expect(await running.evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).backgroundImage)).not.toBe(await stopped.evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).backgroundImage))
  expect(await stopped.locator('.model-orbit').evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).filter)).toBe('grayscale(1)')
  expect(await running.locator('.model-blob').evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).width)).toBe('21px')
  expect(await running.locator('.model-blob').evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).animationName)).toBe('none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  expect(await running.locator('.model-blob').evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).animationDuration)).toBe('2.5s')
  await page.emulateMedia({ reducedMotion: 'reduce' })

  const expandedStatusBounds = await page.locator('.right-pane-status').boundingBox()
  await panel.getByRole('button', { name: 'Collapse models' }).focus()
  await page.keyboard.press('Enter')
  await expect(panel.getByRole('button', { name: 'Expand models' })).toHaveAttribute('aria-expanded', 'false')
  await expect(grid).toBeHidden()
  await expect(panel.getByRole('button')).toHaveCount(2)
  await expect(panel.getByRole('status')).toHaveText('MLX · 2 running')
  const collapsedHistory = await page.locator('.right-pane-content').boundingBox()
  const stripBounds = await page.locator('.right-pane-status').boundingBox()
  expect(collapsedHistory!.height - historySize!.height).toBeGreaterThanOrEqual(expandedStatusBounds!.height - stripBounds!.height - 2)
  const paneBounds = await page.locator('.workspace-right-pane').boundingBox()
  expect(stripBounds!.height).toBeLessThanOrEqual(36)
  expect(Math.abs(stripBounds!.y + stripBounds!.height - paneBounds!.y - paneBounds!.height)).toBeLessThanOrEqual(1)
  const darkCollapsedScreenshot = testInfo.outputPath('folio-model-collapsed-dark.png')
  await page.screenshot({ path: darkCollapsedScreenshot })
  await testInfo.attach('model-collapsed-dark', { path: darkCollapsedScreenshot, contentType: 'image/png' })
  status = { ...status, models: status.models.map((model) => model.id === 'gemma4' ? { ...model, loaded: false } : model) }
  await expect(panel.getByRole('status')).toHaveText('MLX · 1 running')
  status = modelStatus()
  await expect(panel.getByRole('status')).toHaveText('MLX · 2 running')
  await page.reload()
  await expect(panel.getByRole('button', { name: 'Expand models' })).toHaveAttribute('aria-expanded', 'false')
  await expect(panel.getByRole('status')).toHaveText('MLX · 2 running')
  await panel.getByRole('button', { name: 'Expand models' }).focus()
  await page.keyboard.press('Space')
  await expect(grid).toBeVisible()
  await panel.getByRole('button', { name: 'Stop Gemma 4 E4B' }).click()
  await expect(panel.getByRole('button', { name: 'Start Gemma 4 E4B' })).toBeEnabled()
  await panel.getByRole('button', { name: 'Start Whisper Large v3 Turbo' }).focus()
  await page.keyboard.press('Enter')
  await expect(panel.getByRole('button', { name: 'Stop Whisper Large v3 Turbo' })).toBeEnabled()
  expect(mutations).toEqual(['gemma4/unload', 'whisper/load'])
  await expect.poll(orderedNames).toEqual(['EmbeddingGemma', 'Whisper Turbo', 'Gemma 4 E4B'])

  status = { ...status, models: status.models.map((model) => model.id === 'whisper' ? { ...model, busy: true, requestCount: 1 } : model) }
  await expect(panel.getByRole('button', { name: 'Stop Whisper Large v3 Turbo' })).toBeDisabled()
  await expect(panel.getByText('1 active request')).toBeVisible()
  expect(await panel.getByRole('button', { name: 'Stop Whisper Large v3 Turbo' }).locator('.model-blob-core').evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).animationName)).toBe('none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  expect(await panel.getByRole('button', { name: 'Stop Whisper Large v3 Turbo' }).locator('.model-blob-core').evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).animationDuration)).toBe('1.8s')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  status = { ...status, activeModel: 'gemma4', models: status.models.map((model) => model.id === 'whisper' ? { ...model, loaded: false, busy: false, requestCount: 0 } : model.id === 'gemma4' ? { ...model, loaded: true } : model) }
  await expect(panel.getByRole('button', { name: 'Start Whisper Large v3 Turbo' })).toBeEnabled()
  await expect(panel.getByRole('button', { name: 'Stop Gemma 4 E4B' })).toBeEnabled()

  await expect.poll(orderedNames).toEqual(['Gemma 4 E4B', 'EmbeddingGemma', 'Whisper Turbo'])
  await panel.getByRole('button', { name: 'Manage', exact: true }).click()
  const settings = page.getByRole('region', { name: 'Local models' })
  await expect(settings).toBeVisible()
  const whisperRow = settings.locator('.model-settings-row').filter({ hasText: 'Whisper Large v3 Turbo' })
  await expect(whisperRow.getByRole('button', { name: 'Remove' })).toBeEnabled()
  await expect(settings.getByRole('radio', { name: /Whisper/ })).toHaveCount(2)
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close', exact: true }).click()

  await page.locator('html').evaluate((element) => { element.setAttribute('data-theme', 'light') })
  await page.setViewportSize({ width: 850, height: 900 })
  await shortenMlxPanel(page)
  await grid.evaluate((element) => { element.scrollTop = 0 })
  const narrowGrid = await grid.evaluate((element) => ({ height: element.clientHeight, content: element.scrollHeight, width: element.clientWidth, scrollWidth: element.scrollWidth }))
  expect(narrowGrid.height).toBeLessThanOrEqual(340)
  expect(narrowGrid.content).toBeGreaterThan(narrowGrid.height)
  expect(narrowGrid.scrollWidth).toBeLessThanOrEqual(narrowGrid.width)
  await grid.focus()
  await page.keyboard.press('End')
  await expect.poll(() => grid.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  expect(await panel.getByRole('button', { name: 'Start Whisper Large v3 Turbo' }).evaluate((element) => element.ownerDocument.defaultView!.getComputedStyle(element).backgroundColor)).toBe('rgb(237, 240, 244)')
  const lightNarrowGridScreenshot = testInfo.outputPath('folio-model-grid-light-narrow.png')
  await panel.screenshot({ path: lightNarrowGridScreenshot })
  await testInfo.attach('model-grid-light-narrow', { path: lightNarrowGridScreenshot, contentType: 'image/png' })
  const lightNarrowWorkspaceScreenshot = testInfo.outputPath('folio-model-workspace-light-narrow.png')
  await page.screenshot({ path: lightNarrowWorkspaceScreenshot })
  await testInfo.attach('model-workspace-light-narrow', { path: lightNarrowWorkspaceScreenshot, contentType: 'image/png' })
  const bounds = await panel.evaluate((element) => ({ width: element.clientWidth, scroll: element.scrollWidth }))
  expect(bounds.scroll).toBeLessThanOrEqual(bounds.width)
  const lightHistory = await page.locator('.right-pane-content').boundingBox()
  const lightExpandedStatusHeight = (await page.locator('.right-pane-status').boundingBox())!.height
  await panel.getByRole('button', { name: 'Collapse models' }).click()
  await expect(panel.getByRole('status')).toHaveText('MLX · 2 running')
  const lightCollapsedHistory = await page.locator('.right-pane-content').boundingBox()
  const lightStrip = await page.locator('.right-pane-status').boundingBox()
  expect(lightCollapsedHistory!.height - lightHistory!.height).toBeGreaterThanOrEqual(lightExpandedStatusHeight - lightStrip!.height - 2)
  const lightPane = await page.locator('.workspace-right-pane').boundingBox()
  expect(lightStrip!.height).toBeLessThanOrEqual(36)
  expect(Math.abs(lightStrip!.y + lightStrip!.height - lightPane!.y - lightPane!.height)).toBeLessThanOrEqual(1)
  expect(await panel.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  const lightCollapsedScreenshot = testInfo.outputPath('folio-model-collapsed-light-narrow.png')
  await page.screenshot({ path: lightCollapsedScreenshot })
  await testInfo.attach('model-collapsed-light-narrow', { path: lightCollapsedScreenshot, contentType: 'image/png' })
  await panel.getByRole('button', { name: 'Manage', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Local models' })).toBeVisible()
})

for (const variant of [
  { id: 'whisperlarge', name: 'Whisper Large v3', bytes: 3_100_000_000, radioName: /Whisper Large v3.*3\.1 GB/ },
  { id: 'nordlyd', name: 'Nordlyd ASR Preview', bytes: 1_560_000_000, radioName: /^Nordlyd ASR Preview\s*Norwegian Bokmål/ },
  { id: 'nordlydlarge', name: 'Nordlyd ASR Preview 1.7B', bytes: 4_080_000_000, radioName: /Nordlyd ASR Preview 1\.7B/ },
] satisfies { id: MlxTranscriptionModelId; name: string; bytes: number; radioName: RegExp }[]) {
test(`selects, persists, downloads, and removes ${variant.name} independently`, async ({ page }) => {
  const initialStatus = modelStatus()
  let status: MlxStatus = variant.id.startsWith('nordlyd')
    ? { ...initialStatus, models: [...initialStatus.models, { id: variant.id, name: variant.name, purpose: 'transcription', selected: false, installed: false, loaded: false, memory: null, downloadSizeBytes: variant.bytes, downloadSizeIsEstimate: true }] }
    : initialStatus
  const selections: string[] = []
  let selectionRequestCount = 0
  await page.addInitScript(() => localStorage.setItem('folio:model-setup-prompt-seen', '1'))
  await page.route('**/api/mlx/status', (route) => route.fulfill({ json: status }))
  await page.route('**/api/mlx/models/transcription-selection', async (route) => {
    selectionRequestCount += 1
    expect(route.request().method()).toBe('PUT')
    const { id } = JSON.parse(route.request().postData() || '{}') as { id: MlxTranscriptionModelId }
    expect(id).toBe(variant.id)
    selections.push(id)
    status = { ...status, selectedTranscriptionModel: id, models: status.models.map((model) => ({ ...model, selected: model.id === id || model.id === status.selectedGenerationModel })) }
    await route.fulfill({ json: status })
  })
  await page.route('**/api/mlx/models/*/install', async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-2) as MlxTranscriptionModelId
    status = { ...status, installing: [id], downloads: [{ id, progress: { downloadedBytes: 0, totalBytes: variant.bytes, percent: 0, phase: 'downloading' } }] }
    await route.fulfill({ json: status })
  })
  await page.route('**/api/mlx/models/*/remove', async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-2) as MlxTranscriptionModelId
    status = { ...status, models: status.models.map((model) => model.id === id ? { ...model, installed: false, loaded: false } : model) }
    await route.fulfill({ json: status })
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Manage', exact: true }).click()
  const settings = page.getByRole('region', { name: 'Local models' })
  const modelChoice = settings.getByRole('radio', { name: variant.radioName })
  await expect(modelChoice).not.toBeChecked()
  await modelChoice.click()
  await expect(modelChoice).toBeChecked()
  await expect(settings.getByRole('radio', { name: /^Gemma 4/ })).toBeChecked()
  await expect(settings.getByRole('status').filter({ hasText: 'selected transcription model is not installed' })).toBeVisible()
  expect(selections).toEqual([variant.id])
  expect(selectionRequestCount).toBe(1)
  await page.reload()
  await page.getByRole('button', { name: 'Manage', exact: true }).click()
  const persistedSettings = page.getByRole('region', { name: 'Local models' })
  await expect(persistedSettings.getByRole('radio', { name: variant.radioName })).toBeChecked()
  const modelRow = persistedSettings.getByRole('radio', { name: variant.radioName }).locator('xpath=ancestor::article')
  await modelRow.getByRole('button', { name: 'Download' }).click()
  const modelProgress = modelRow.getByRole('progressbar', { name: `Downloading ${variant.name}` })
  await expect(modelProgress).toBeVisible()
  await expect(modelProgress).not.toHaveAttribute('value')
  await expect(modelRow.getByText('Preparing download')).toBeVisible()
  status = { ...status, downloads: [{ id: variant.id, progress: { downloadedBytes: variant.bytes * 0.25, totalBytes: variant.bytes, percent: 25, phase: 'downloading' } }] }
  await expect(modelProgress).toHaveAttribute('value', '25')
  status = { ...status, downloads: [{ id: variant.id, progress: { downloadedBytes: variant.bytes * 0.75, totalBytes: variant.bytes, percent: 75, phase: 'downloading' } }] }
  await expect(modelProgress).toHaveAttribute('value', '75')
  status = { ...status, installing: [], downloads: [], models: status.models.map((model) => model.id === variant.id ? { ...model, installed: true } : model) }
  await expect(modelRow.getByRole('button', { name: 'Remove' })).toBeEnabled()
  await expect(modelProgress).toHaveCount(0)
  await modelRow.getByRole('button', { name: 'Remove' }).click()
  await expect(modelRow.getByRole('button', { name: 'Download' })).toBeEnabled()
  await expect(persistedSettings.getByRole('radio', { name: variant.radioName })).toBeChecked()
})
}
