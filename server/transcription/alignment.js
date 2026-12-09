import { randomUUID } from 'node:crypto'
import { NORDLYD_ALIGNER_MODEL, NORDLYD_ALIGNER_MODEL_ID, TRANSCRIPTION_MODELS } from './models.js'
import { installedSnapshot } from './snapshots.js'
import { normalizeAlignedWords } from './segments.js'
import { runHelper } from './helper.js'

export function needsWordAlignment(modelId) {
  return Boolean(TRANSCRIPTION_MODELS[modelId]?.installDependencies?.includes(NORDLYD_ALIGNER_MODEL_ID))
}

export async function requireWordAligner(cacheRoot) {
  const snapshot = await installedSnapshot(cacheRoot, NORDLYD_ALIGNER_MODEL)
  if (!snapshot) throw Object.assign(new Error('Install the Nordlyd Forced Aligner in Settings → Models to create word timestamps.'), { statusCode: 409 })
  return snapshot
}

export async function wordAlignmentStatus(modelId, { shared, localStatus }) {
  if (!needsWordAlignment(modelId)) return null
  const local = await localStatus(NORDLYD_ALIGNER_MODEL_ID)
  const installed = shared?.models?.find((model) => model.id === NORDLYD_ALIGNER_MODEL_ID)?.installed ?? local.modelState === 'ready'
  const progress = shared?.downloads?.find((download) => download.id === NORDLYD_ALIGNER_MODEL_ID)?.progress
  const downloading = Boolean(progress) || local.installing
  return {
    modelName: NORDLYD_ALIGNER_MODEL.name,
    modelState: installed ? 'ready' : downloading ? 'downloading' : 'missing',
    downloadedBytes: progress?.downloadedBytes ?? local.downloadedBytes,
    totalBytes: progress?.totalBytes ?? local.totalBytes,
    downloadPercent: progress?.percent ?? local.downloadPercent,
    canInstall: shared ? local.available && shared.helperAvailable : local.canInstall,
  }
}

/** ASR has already unloaded; alignment uses its own model slot before speaker identification. */
export async function alignTranscriptWindows({ runtime, cacheRoot, executable, audioPath, segments, signal, onProgress }) {
  const snapshot = await requireWordAligner(cacheRoot)
  let response
  if (!runtime.transcriptionRunner && runtime.mlxService?.align) {
    response = await runtime.mlxService.align(audioPath, segments, { signal, onProgress })
  } else {
    const request = { id: randomUUID(), operation: 'align', audioPath, segments }
    const model = NORDLYD_ALIGNER_MODEL
    const run = () => (runtime.transcriptionRunner || runHelper)({
      executable, cacheRoot, signal, request,
      args: ['--task', model.task, '--model', model.repository, '--revision', model.revision,
        '--operation', 'align', '--model-directory', snapshot],
      onEvent: (event) => {
        if (event.event === 'transcription-progress' && event.id === request.id) onProgress?.(event.percent)
      },
      timeoutMs: 6 * 60 * 60_000,
    })
    response = runtime.mlxService?.withModelActivity
      ? await runtime.mlxService.withModelActivity(model.id, run) : await run()
  }
  return normalizeAlignedWords(response?.segments, segments)
}
