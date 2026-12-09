import fs from 'node:fs/promises'
import { installedSnapshot, repositoryRoot } from './snapshots.js'

/** Shares the audio installer lifecycle between selectable ASR models and the required aligner. */
export function registerAudioModelAdapters(runtime, { models, cacheRoot, localStatus, installRaw, isBusy, close }) {
  for (const model of Object.values(models)) {
    runtime.mlxService?.registerExternalModel?.(model.id, {
      snapshot: () => installedSnapshot(cacheRoot, model),
      status: async () => {
        const current = await localStatus(model.id)
        return {
          installed: current.modelState === 'ready',
          loading: current.installing,
          progress: current.installing ? {
            downloadedBytes: current.downloadedBytes, totalBytes: current.totalBytes,
            percent: current.downloadPercent,
            phase: current.modelState === 'ready' ? 'loading' : 'downloading',
          } : null,
        }
      },
      install: async () => { await installRaw(model.id); return runtime.mlxService.status() },
      remove: async () => {
        if (isBusy(model.id)) throw Object.assign(new Error('Wait for transcription activity to finish before removing it.'), { statusCode: 409 })
        await fs.rm(repositoryRoot(cacheRoot, model), { recursive: true, force: true })
        return runtime.mlxService.status()
      },
      close,
    })
  }
}
