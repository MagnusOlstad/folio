# Transcription

Audio is transcribed on-device with Whisper or the optional Nordlyd ASR preview through the bundled MLX helper (`folio-mlx`). Nordlyd offers pinned 0.6B and 1.7B checkpoints for Norwegian Bokmål. Both downloads include the shared Nordlyd Forced Aligner (about 3.7 GB), which is required for transcription. Nothing leaves the machine.

## Recording sources

The recorder in the Recordings dock captures the microphone by default. In the desktop app on macOS 14.2 or later and Windows a **Record** menu next to it also offers **System audio** and **Microphone + system audio** (the default there), so a Zoom, Teams, or Meet call on headphones can be recorded with both sides in one file. The choice is remembered in `folio:recording-source`. The browser build only offers the microphone.

- System audio is captured with Chromium's loopback capture through `getDisplayMedia`. The Electron main process answers the request for the app's own window only, and the renderer discards the video track immediately; no screen content is recorded.
- On macOS, allow FolioNotes under System Settings > Privacy & Security > Screen & System Audio Recording (the recorder offers an **Open System Settings** button when capture fails), then try again. macOS may ask you to restart the app after granting access.
- Mixed recordings are mixed on this device into one mono stream. Use headphones so the meeting is not also picked up by the microphone.
- While recording, small level meters show each source. A source that stays silent for 8 seconds gets an inline warning, for example when the meeting is not playing on this Mac. Stopping the screen/audio share from macOS ends the recording and keeps what was captured.
- Recordings are converted on-device to mono 16-bit WAV at 16 kHz (Whisper's native rate), about 115 MB per hour. A recording can run up to 4 hours; the existing 500 MB audio limit still applies after conversion. The result goes through the normal import, transcription, and speaker-label flow.

## Transcript format

Whisper runs with timestamp tokens enabled and reports one segment per timestamped span (`start`, `end`, `text`, in seconds from the start of the file). Nordlyd transcribes bounded 30 second windows in verbatim mode with language control to preserve English words; mixed-language alignment remains experimental. The forced aligner supplies word timestamps at 80 ms resolution. The ASR model unloads before the aligner loads. Word timestamps are offset to the original recording, including across silent windows. The helper offsets segments by their window start. The server turns the segments into Markdown under `## Transcript`:

```markdown
[01:23] First paragraph of speech, grouped from several segments.

[01:51] Next paragraph, started after a long run or a pause of about 4 seconds.
```

Past one hour the prefix is `[h:mm:ss]`. If a helper build returns no segments, the plain text is kept as before.

## Speaker labels (optional)

Speaker labels are always attempted: whenever the Sortformer speaker model is installed, every transcription is followed by a speaker pass. Without the model, transcription still succeeds and the transcript simply has no speaker labels; the Transcription tab offers the model download. The legacy `identifySpeakers` field in `session.json` and `POST /api/transcriptions/:id/options` are kept for compatibility but no longer decide whether speakers are identified.

**Open draft**: for a transcript with speaker labels, a row offers "Open draft with speakers" (linked to the recording, so speaker renames, moves and splits update it) and "Open draft as plain text" (paragraphs without speaker headings or timestamps, no `## Speakers` section, not linked to the recording). Without speaker labels there is a single "Open draft".

- Speaker recognition uses NVIDIA's Sortformer through `MLXAudioVAD` (`mlx-community/diar_streaming_sortformer_4spk-v2.1-fp16`), a separate download that happens only on request. It is pinned to Hugging Face commit `e23e6404bd9859e93edbf94a740eb1c7fc58f12e` (`config.json` and `model.safetensors`, about 236 MB) and supports up to 4 speakers.
- It runs after transcription has finished, in its own MLX model slot, so the selected ASR model is unloaded first and both models are not resident together.
- Each transcript segment goes to the speaker with the greatest time overlap (a nearby turn, then the neighbouring segment, when nothing overlaps). Speakers are numbered by first appearance, and consecutive segments from one speaker merge into a turn:
- With Nordlyd, the existing overlap assignment labels individual aligned words. Adjacent words are then grouped into readable phrases without crossing speaker changes, preserving the recording player and speaker editing controls. Missing or failed alignment stops transcription rather than substituting chunk timestamps.

```markdown
**{{speaker1}}** [01:23]
Welcome to the review.

**{{speaker2}}** [01:31]
Thanks for having me.
```

- Speaker names are note variables. The stored transcript references `{{speakerN}}`, and the draft gets a `## Speakers` section (between `## Summary` and `## Transcript`) with one definition line per speaker. Rename a speaker by editing its line; every reference in the note follows:

```markdown
## Speakers

speaker1:: Alex
speaker2:: Speaker 2
```

- `result.json` lists the speakers that appear in `speakerNumbers` (for example `[1, 2]`); `speakers` stays a boolean. Timestamp-only transcripts have no Speakers section.

- If the speaker pass fails or finds no turns, the timestamped transcript is kept and `result.speakerWarning` explains why. Cancelling still cancels the whole job.
- Summaries are generated from the `## Transcript` section of the draft. The client resolves `{{speakerN}}` through the draft's `## Speakers` lines before sending it, so the summary uses the real names (`Speaker N` for a speaker without a usable line).
- The semantic index drops timestamps and speaker headers (`server/knowledge/transcript-markup.js`) so they do not affect embeddings.

## Re-transcribe

A ready session keeps its audio, so it can be transcribed again (for example with a different Whisper model selected, or with speaker labels switched on). The Transcription tab offers **Re-transcribe** on ready items; it asks for inline confirmation.

- API: `POST /api/transcriptions/:id/process` with `{ "retranscribe": true }`. Without the flag a ready session still returns its stored result unchanged. `POST /api/transcriptions/:id/options` now also accepts a ready session (it is rejected only while the session is transcribing).
- The run uses the currently selected Whisper model and identifies speakers when the speaker model is installed. `result.json` is replaced only on success; on failure or cancellation the previous result and the `ready` state are kept.
- A successful run replaces only the `## Transcript` section of the linked open draft. In `## Speakers` every existing `speakerN::` line is kept (including names you edited), definitions for newly appearing speakers are appended, and the section is created before `## Transcript` if the draft had none. The title, summary, and other text are untouched. With no open linked draft, a new draft is created as "Open draft" does. The merge is `applyRetranscription` in `src/features/transcription/model/retranscribe.ts`.

## Playback and speaker correction

- `GET /api/transcriptions/:id/audio` streams the stored recording with HTTP Range support (`206`, `Accept-Ranges: bytes`, `416` when unsatisfiable) and an audio `Content-Type` from the file extension. It is `Cache-Control: no-store` because the audio can be replaced. The bundle can be passed as `?bundle=` so an `<audio src>` works. `400` for an invalid ID, `404` when the session or recording is missing.
- `POST /api/transcriptions/:id/segments/speaker` with `{ "index": 3, "speaker": 2 }` reassigns one segment (0-based `index`) to speaker 1-4 and returns `{ "result" }`, the full updated `result.json`. `transcript`, `speakerNumbers`, `speakerCount` and `speakers` are rebuilt from the segments; `plainText`, `summary` and other fields are kept. Speakers are not renumbered, so `speakerN::` names in the note stay valid and a new number (for example 3) can appear. `400` for a bad body, an out-of-range index or speaker, or a result without speaker labels; `404` for a missing session or result; `409` while the session is transcribing.
- `POST /api/transcriptions/:id/segments/split` with `{ "index": 3, "offset": 12, "speaker": 2 }` splits segment `index` at character `offset` of its text, which must be a word boundary with text on both sides. The split time is estimated proportionally by characters (segments have no word timestamps). The first part keeps the speaker; the second takes `speaker` (1-4, or the same speaker when omitted or `null`). Returns `{ "result" }` like `segments/speaker`, with the same `400`/`404`/`409` cases.
- `POST /api/transcriptions/:id/segments/merge` with `{ "index": 4 }` merges segment `index` into the previous one (keeping the previous speaker), which also undoes a split. `400` for index 0 or out of range; otherwise as above.

## Native patches

The pinned `mlx-audio-swift` revision `8d86630` is patched when the helper is built (`experiments/mlx-swift/Patches/`): `whisper-language-detection-pinned-8d86630.patch`, then `whisper-timestamps-pinned-8d86630.patch`, which adds opt-in `WhisperModel.timestampsEnabled` (OpenAI's timestamp rules and per-segment output). Upstream behaviour is unchanged unless it is switched on.
