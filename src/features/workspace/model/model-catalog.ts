import { MLX_GENERATION_MODEL, type MlxModelId, type MlxStatus, type MlxTranscriptionModelId } from "../../../domain/types.ts";

export const modelCatalog: { id: MlxModelId; name: string; gridName?: string; purpose: string; description: string; bytes: number; generation: boolean; transcription?: boolean; requiredFor?: readonly MlxTranscriptionModelId[] }[] = [
  { id: "gemma4", name: "Gemma 4 E4B", purpose: "Filing & Ask", description: "4-bit · about 5.2 GB", bytes: 5_180_000_000, generation: true },
  { id: "qwen35", name: "Qwen 3.5 4B", purpose: "Filing & Ask", description: "4-bit · about 3.1 GB", bytes: 3_060_000_000, generation: true },
  { id: "llama32", name: "Llama 3.2 3B Instruct", gridName: "Llama 3.2 3B", purpose: "Filing & Ask", description: "4-bit · about 1.8 GB", bytes: 1_810_000_000, generation: true },
  { id: "embeddinggemma", name: "EmbeddingGemma", purpose: "Semantic search", description: "Fixed embedding model · about 212 MB", bytes: 212_000_000, generation: false },
  { id: "whisper", name: "Whisper Large v3 Turbo", gridName: "Whisper Turbo", purpose: "Transcription", description: "Large v3 Turbo · about 1.6 GB", bytes: 1_610_000_000, generation: false, transcription: true },
  { id: "whisperlarge", name: "Whisper Large v3", gridName: "Whisper Large v3", purpose: "Transcription", description: "Large v3 · about 3.1 GB", bytes: 3_100_000_000, generation: false, transcription: true },
  { id: "nordlyd", name: "Nordlyd ASR Preview", purpose: "Transcription", description: "Norwegian Bokmål · preview · about 1.6 GB", bytes: 1_560_000_000, generation: false, transcription: true },
  { id: "nordlydlarge", name: "Nordlyd ASR Preview 1.7B", purpose: "Transcription", description: "Norwegian Bokmål · preview · about 4.1 GB", bytes: 4_080_000_000, generation: false, transcription: true },
  { id: "nordlyd-aligner", name: "Nordlyd Forced Aligner", purpose: "Word alignment", description: "Required for Nordlyd word timestamps · about 3.7 GB", bytes: 3_670_000_000, generation: false, requiredFor: ["nordlyd", "nordlydlarge"] },
  { id: "sortformer", name: "Sortformer Speaker Labels", gridName: "Sortformer", purpose: "Speaker labels", description: "Up to 4 speakers · about 236 MB, optional", bytes: 236_110_000, generation: false },
  { id: "lightonocr", name: "LightOnOCR 3 1B", purpose: "Text extraction", description: "BF16 · about 2.0 GB", bytes: 2_020_000_000, generation: false },
];

/** Prioritize live work, then installed models, with stable catalog ties. */
export function orderedModelCatalog(status: MlxStatus | null, actionModel?: MlxModelId | null, action?: string | null) {
  const available = Boolean(status?.available && status.helperAvailable);
  const priority = (id: MlxModelId) => {
    const model = status?.models.find((item) => item.id === id);
    if (!model?.installed) return 2;
    // A missing model being downloaded is still missing, even if the helper
    // reports its installation as loading. Only installed work is active.
    const active = model.loaded || model.busy || Boolean(model.requestCount) || model.loading
      || (actionModel === id && action === "load");
    return available && active ? 0 : 1;
  };
  return modelCatalog.toSorted((left, right) => priority(left.id) - priority(right.id));
}

/**
 * Models shown in the workspace panel follow configured choices plus the fixed embedding model.
 * The optional OCR and speaker-label models appear only once installed, so it is not noise for users who never extract text.
 */
export function selectedWorkspaceModelCatalog(status: MlxStatus | null, actionModel?: MlxModelId | null, action?: string | null) {
  const selectedModels = new Set<MlxModelId>([
    status?.selectedGenerationModel ?? MLX_GENERATION_MODEL.id,
    status?.selectedTranscriptionModel ?? "whisper",
    "embeddinggemma",
  ]);
  const selectedTranscriptionModel = status?.selectedTranscriptionModel ?? "whisper";
  if (modelCatalog.some((definition) => definition.id === "nordlyd-aligner" && definition.requiredFor?.includes(selectedTranscriptionModel))) selectedModels.add("nordlyd-aligner");
  // The image-description model can differ from the generation model, so it needs its own row.
  if (status?.selectedCaptionModel) selectedModels.add(status.selectedCaptionModel);
  return orderedModelCatalog(status, actionModel, action)
    .filter((definition) => selectedModels.has(definition.id)
      || Boolean(definition.requiredFor?.includes(selectedTranscriptionModel))
      || Boolean(definition.requiredFor && (status?.installing?.includes(definition.id)
        || status?.downloads?.some((download) => download.id === definition.id)
        || status?.models.find((model) => model.id === definition.id)?.installed
        || status?.models.find((model) => model.id === definition.id)?.busy
        || status?.models.find((model) => model.id === definition.id)?.loading))
      || ((definition.id === "lightonocr" || definition.id === "sortformer") && Boolean(status?.models.find((model) => model.id === definition.id)?.installed)));
}

/** Purpose label for a pane row, reflecting image descriptions when the model is the selected caption model. */
export function workspaceModelPurpose(definition: { id: MlxModelId; purpose: string }, status: MlxStatus | null) {
  if (!status?.selectedCaptionModel || status.selectedCaptionModel !== definition.id) return definition.purpose;
  const generationId = status.selectedGenerationModel ?? MLX_GENERATION_MODEL.id;
  return generationId === definition.id ? `${definition.purpose} · Image descriptions` : "Image descriptions";
}

export function formatModelBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "kB", "MB", "GB", "TB"];
  const power = Math.min(Math.floor(Math.log10(bytes) / 3), units.length - 1);
  const size = bytes / 1000 ** power;
  const digits = power === 0 || size >= 100 ? 0 : power >= 3 ? 2 : 1;
  return `${size.toFixed(digits)} ${units[power]}`;
}
