export type Note = {
  id: string;
  rawId: string | null;
  title: string;
  type: string;
  description: string;
  tags: string[];
  relatedIds: string[];
  createdAt: string;
  updatedAt?: string;
  classifiedByModel: boolean;
  status: "draft" | "stable" | "deprecated";
  staleAfter: string | null;
  stale: boolean;
  filedBy: string | null;
  filedAt: string | null;
};

export type Relationship = {
  id: string;
  title: string;
  type: string;
  description: string;
  createdAt: string;
  relation: string;
  origin: "frontmatter" | "content" | "semantic";
};

export type SearchResult = Note & { snippet: string; score: number };
export type NoteDetail = Note & {
  content: string;
  movable: boolean;
  links: Relationship[];
  backlinks: Relationship[];
  suggestions: Relationship[];
};
export type NoteUpdateResult = NoteDetail & {
  oldId: string;
  newId: string;
  warning: string | null;
};
export type NoteHistoryEntry = {
  revision: string;
  authoredAt: string;
  title: string;
};
export type NoteHistoryPage = {
  entries: NoteHistoryEntry[];
  nextCursor: string | null;
};
export type NoteHistorySnapshot = {
  revision: string;
  note: Pick<NoteDetail, "title" | "description" | "tags" | "status" | "staleAfter" | "content">;
  diff: string;
};
export type FilingMode = "new" | "existing" | "todo" | "daily";
export type FilingProposal = {
  directory: string;
  filename: string;
  title: string;
  description: string;
  tags: string[];
};
export type Filing = {
  id: string;
  draftId: string;
  mode: FilingMode;
  destinationId: string | null;
  actor: string;
  proposal: FilingProposal;
  standaloneProposal?: FilingProposal;
};
export type FilingConfirmResult = {
  note: Note;
  notes: Note[];
  warning: string | null;
  oldId: string;
  newId: string;
  appended: boolean;
  sourceRemoved?: boolean;
};
export type ViewerDocument = {
  id: string;
  title: string;
  type: string;
  description: string;
  tags: string[];
  createdAt: string;
  content: string;
  deletable: boolean;
  movable: boolean;
  status: "draft" | "stable" | "deprecated";
  staleAfter: string | null;
  stale: boolean;
  filedBy: string | null;
  filedAt: string | null;
  links: Relationship[];
  backlinks: Relationship[];
  suggestions: Relationship[];
  updatedAt?: string;
};
export type FileMoveResult = {
  oldId: string;
  newId: string;
  warning: string | null;
  note: ViewerDocument;
};
export type RefileResult = {
  oldId: string;
  newId: string;
  warning: string | null;
  note: NoteDetail & { deletable: boolean };
};
export type BundleFile = {
  id: string;
  name: string;
  title: string;
  createdAt: string;
  directory: string;
  type: string;
  deletable: boolean;
  movable: boolean;
  filedBy: string | null;
  filedAt: string | null;
};
export type BundleDirectory = { path: string };
export type Bundle = {
  id: string;
  name: string;
  markdownPath: string;
  managed: boolean;
  detached: boolean;
};
export type BundleRegistryResponse = {
  version: 1;
  bundles: Bundle[];
  error: string | null;
};
export type StoredDraft = {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};
export type VersionInfo = {
  version: string;
  repo: string;
  latest: string | null;
  latestUrl?: string;
  checkError?: string | null;
  updateAvailable: boolean;
};
export type DesktopUpdateState = {
  status: "checking" | "idle" | "available" | "downloading" | "downloaded" | "staging" | "installing" | "error";
  version: string | null;
  percent: number | null;
  error: string | null;
};
export type MlxModelId = "gemma4" | "qwen35" | "llama32" | "embeddinggemma" | "whisper" | "whisperlarge" | "nordlyd" | "nordlydlarge" | "nordlyd-aligner" | "sortformer" | "lightonocr";
export type MlxTranscriptionModelId = "whisper" | "whisperlarge" | "nordlyd" | "nordlydlarge";
export const MLX_CAPTION_MODEL_IDS = ["gemma4", "qwen35"] as const;
export type MlxCaptionModelId = (typeof MLX_CAPTION_MODEL_IDS)[number];
export function isMlxCaptionModelId(value: unknown): value is MlxCaptionModelId {
  return (MLX_CAPTION_MODEL_IDS as readonly unknown[]).includes(value);
}
export const MLX_GENERATION_MODEL = { id: "gemma4", name: "Gemma 4 E4B" } as const satisfies {
  id: MlxModelId;
  name: string;
};
export type MlxModelStatus = {
  id: MlxModelId;
  name: string;
  purpose: "generation" | "embeddings" | "transcription" | "alignment" | "diarization" | "ocr";
  downloadSizeBytes: number;
  downloadSizeIsEstimate: boolean;
  selected: boolean;
  installed: boolean;
  loaded: boolean;
  loading?: boolean;
  busy?: boolean;
  requestCount?: number;
  memory: { activeBytes: number; cacheBytes: number; peakResidentBytes: number } | null;
};
export type MlxDownloadProgress = {
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  phase: "downloading" | "loading";
};
export type MlxStatus = {
  available: boolean;
  helperAvailable: boolean;
  keepAliveMs: number;
  activeModel?: MlxModelId | null;
  installing: MlxModelId[];
  selectedGenerationModel: MlxModelId;
  selectedTranscriptionModel?: MlxTranscriptionModelId;
  /** Model that writes image descriptions, or null when none is chosen. */
  selectedCaptionModel?: MlxCaptionModelId | null;
  downloads: { id: MlxModelId; progress: MlxDownloadProgress | null }[];
  models: MlxModelStatus[];
};
export type AskResult = {
  answer: string;
  sources: Note[];
  model: string;
  retrieval: string;
};
export type SidebarMode = "explore" | "search" | "ask";
export type TabGroup = {
  id: string;
  tabs: string[];
  activeId: string | null;
  previewId: string | null;
};
export type TreeDirectory = {
  name: string;
  path: string;
  directories: TreeDirectory[];
  files: BundleFile[];
};
export type EditorIntent = { lineNumber: number; scrollTop: number };
export type ExpandedDirectoryState = {
  directories: Set<string>;
  restored: boolean;
};
export type MarkdownNode = {
  position?: { start: { line: number }; end: { line: number } };
};
export type NoteTranslationTarget = "en" | "no";
export type NoteTranslationStatus = "ready" | "pending" | "disabled" | "unavailable";
export type NoteLanguageSource = "frontmatter" | "detected";
export type NoteLanguageInfo = {
  id: string;
  noteLanguage: NoteTranslationTarget | null;
  noteLanguageSource: NoteLanguageSource | null;
  /** This note is kept translated in the background. */
  autoTranslate: boolean;
};
export type NoteTranslation = {
  noteLanguage?: NoteTranslationTarget | null;
  noteLanguageSource?: NoteLanguageSource | null;
  autoTranslate?: boolean;
  id: string;
  target: NoteTranslationTarget;
  status: NoteTranslationStatus;
  translatedBlocks: number;
  totalBlocks: number;
  title: string;
  description: string;
  content: string;
};
export type TranslationSettings = { available: boolean };
export type TranslatedExportTarget = "en" | "no" | "de" | "es" | "fr" | "it" | "sv" | "da";
export type TranslatedExportPhase = "queued" | "waiting" | "translating" | "finishing" | "done" | "failed" | "cancelled";
export type TranslatedExportJob = {
  phase?: TranslatedExportPhase;
  /** Latest translated paragraph (at most 160 characters). */
  lastTranslated?: string | null;
  jobId: string;
  id: string;
  target: TranslatedExportTarget;
  status: "running" | "done" | "failed" | "cancelled";
  translatedBlocks: number;
  totalBlocks: number;
  /** Paragraphs kept in the original language after the model failed. */
  failedBlocks?: number;
  title?: string;
  description?: string;
  content?: string;
  error?: string;
};
