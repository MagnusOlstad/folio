import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export const DEFAULT_TRANSCRIPTION_MODEL_ID = 'whisper'
export const NORDLYD_ALIGNER_MODEL_ID = 'nordlyd-aligner'
export const NORDLYD_ALIGNER_MODEL = Object.freeze({
  id: NORDLYD_ALIGNER_MODEL_ID,
  name: 'Nordlyd Forced Aligner',
  purpose: 'alignment',
  repository: 'NbAiLab/nordlyd-forcedaligner-qwen06B-dec26preview',
  revision: '8f6ec76cec5e223cedb0d170919ea3e31cbb6c9f',
  task: 'alignment',
  downloadSizeBytes: 3_670_000_000,
  requiredFiles: Object.freeze(['config.json', 'model.safetensors', 'tokenizer.json', 'tokenizer_config.json']),
})

const nordlydTokenizerFiles = Object.freeze(['tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'added_tokens.json', 'vocab.json', 'merges.txt', 'generation_config.json', 'preprocessor_config.json', 'chat_template.jinja'])
const nordlydRequiredFiles = Object.freeze(['config.json', 'model.safetensors', ...nordlydTokenizerFiles])
const nordlydDependencies = Object.freeze([NORDLYD_ALIGNER_MODEL_ID])

export const TRANSCRIPTION_MODELS = Object.freeze({
  whisper: Object.freeze({
    id: 'whisper',
    name: 'Whisper Large v3 Turbo',
    purpose: 'transcription',
    repository: 'mlx-community/whisper-large-v3-turbo',
    revision: 'a4aaeec0636e6fef84abdcbe3544cb2bf7e9f6fb',
    task: 'transcription',
    downloadSizeBytes: 1_610_000_000,
    requiredFiles: Object.freeze(['config.json', 'weights.safetensors', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'added_tokens.json', 'vocab.json', 'merges.txt', 'normalizer.json', 'generation_config.json']),
  }),
  whisperlarge: Object.freeze({
    id: 'whisperlarge',
    name: 'Whisper Large v3',
    purpose: 'transcription',
    task: 'transcription',
    repository: 'mlx-community/whisper-large-v3-asr-fp16',
    revision: 'f4b9d561e7f1a5c0587726ff7ff03da2cc80fcf9',
    downloadSizeBytes: 3_090_000_000,
    requiredFiles: Object.freeze(['config.json', 'model.safetensors', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'added_tokens.json', 'vocab.json', 'merges.txt', 'normalizer.json', 'generation_config.json']),
  }),
  nordlyd: Object.freeze({
    id: 'nordlyd',
    name: 'Nordlyd ASR Preview',
    purpose: 'transcription',
    task: 'transcription',
    repository: 'NbAiLab/nordlyd-asr-qwen06B-dec26preview',
    revision: '7d7ee1c93a052b4e4edfb3e0b4f54601e9711d06',
    downloadSizeBytes: 1_560_000_000,
    installDependencies: nordlydDependencies,
    requiredFiles: nordlydRequiredFiles,
  }),
  nordlydlarge: Object.freeze({
    id: 'nordlydlarge',
    name: 'Nordlyd ASR Preview 1.7B',
    purpose: 'transcription',
    task: 'transcription',
    repository: 'NbAiLab/nordlyd-asr-qwen17B-dec26preview',
    revision: '118c1229cbb46bb94ea4dc9e7eac3bbddf1f257f',
    downloadSizeBytes: 4_080_000_000,
    installDependencies: nordlydDependencies,
    requiredFiles: nordlydRequiredFiles,
  }),
})

/** Sortformer speaker diarization is a separate, optional download (never a Whisper choice). */
export const DIARIZATION_MODEL_ID = 'sortformer'
export const DIARIZATION_MODELS = Object.freeze({
  [DIARIZATION_MODEL_ID]: Object.freeze({
    id: DIARIZATION_MODEL_ID,
    name: 'Sortformer Speaker Labels',
    purpose: 'diarization',
    repository: 'mlx-community/diar_streaming_sortformer_4spk-v2.1-fp16',
    revision: 'e23e6404bd9859e93edbf94a740eb1c7fc58f12e',
    task: 'diarization',
    downloadSizeBytes: 236_110_000,
    maxSpeakers: 4,
    requiredFiles: Object.freeze(['config.json', 'model.safetensors']),
  }),
})

export function isTranscriptionModelId(id) {
  return typeof id === 'string' && Object.hasOwn(TRANSCRIPTION_MODELS, id)
}

export function transcriptionModelSelectionPath(modelRoot) {
  return path.join(modelRoot, 'transcription-model.json')
}

export async function readTranscriptionModelPreference(modelRoot) {
  try {
    const saved = JSON.parse(await fs.readFile(transcriptionModelSelectionPath(modelRoot), 'utf8'))
    if (isTranscriptionModelId(saved.id)) return saved.id
  } catch { /* use the default when the preference is missing or corrupt */ }
  return DEFAULT_TRANSCRIPTION_MODEL_ID
}

export async function writeTranscriptionModelPreference(modelRoot, id) {
  if (!isTranscriptionModelId(id)) {
    throw Object.assign(new Error('Choose a transcription model.'), { statusCode: 400 })
  }
  await fs.mkdir(modelRoot, { recursive: true })
  const selectionPath = transcriptionModelSelectionPath(modelRoot)
  const temporaryPath = `${selectionPath}.${randomUUID()}.tmp`
  await fs.writeFile(temporaryPath, JSON.stringify({ id }), 'utf8')
  await fs.rename(temporaryPath, selectionPath)
  return id
}
