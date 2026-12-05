# Creating a FairyTails story ZIP

Open **Admin → Stories → Upload story ZIP**. Select your ZIP, click **Check ZIP**, review the summary, then **Import as draft**. Open the created draft to review and publish it.

## Export an existing story as a template

Open a story in the admin panel, save your changes, then click **Export ZIP** beside the save controls. Export uses the last saved version and includes the referenced illustrations, narration, music, effects, characters, languages and quiz. Shared media appears once inside `media/`. The archive includes `story.json` and a short README.

Unzip it, change `title` and `slug` in `story.json`, replace media/text as needed, then ZIP the contents again. You must change the slug before importing into the same system. If narration text or audio changes, remove its old `timings` and sync again after import. Existing categories, tags and characters are matched as described below. Export follows the same size limits as import.

## Folder structure

Put `story.json` directly at the ZIP root. ZIP the folder's contents, not the enclosing folder. Filenames are case-sensitive. Use forward slashes in paths; do not use computer paths or web URLs.

```text
story.json
cover.png
thumbnail.jpg
ending.png
pages/page_01.png
pages/page_02.mp4
narration/en/page_01.mp3
narration/en/page_02.mp3
sounds/background.mp3
sounds/knock.wav
characters/wolf.png
```

Download the `story.json` template from the import panel. Change its title, slug, description and page text. Replace the example file paths with files in your ZIP. Remove optional properties you do not need. JSON does not allow comments or trailing commas.

## Story settings

- `formatVersion`: always `1`.
- `title`: the story name.
- `slug`: a unique lowercase identifier such as `little-red-riding-hood`. Use letters, numbers and hyphens. An existing slug is rejected; imports never overwrite a story.
- `description`: text shown in the story popup and Cover Page narration area.
- `language`: `en`, `es` or `ka`; defaults to `en`.
- `minAge` / `maxAge`: age range. Lobby groups match overlapping ages.
- `access`: `free` or `premium`; defaults to `free`.
- `cover`: optional image path. If omitted, the Cover Page image is used. A video Cover Page requires a separate cover image before publication.
- `thumbnail`: optional image path; otherwise the cover is used. Recommended lobby size: 1320 × 800.
- `categories` / `tags`: arrays of names. Matching entries are reused; missing entries are created.
- `characters`: array of `{ "name": "Wolf", "image": "characters/wolf.png" }`. Existing characters with the same name are reused without changing their image; new characters require an image.

## Pages, Cover Page and The End Page

`pages` is an array, in reading order, with 1–100 entries. Each page needs an `illustration` image or MP4 path. `name` defaults to `page_1`, `page_2`, etc.

`coverPage` and `endPage` are optional page objects with the same media settings. Their narration is optional voice-over; no narration text is displayed there. The story description appears on the Cover Page; ending actions appear on The End Page.

Page fields:

- `illustration`: PNG, JPG, WebP or MP4. Any dimensions are accepted.
- `transition`: `fade`, `slide` or `none` (default `fade`).
- `transitionMs`: transition duration in milliseconds (default 300).
- `narration`: optional `{ "text": "Story text", "audio": "narration/en/page_01.mp3", "delayMs": 0 }`.
- `music`: optional background music settings, as below.
- `effects`: optional array of sound effect settings, as below.

Narration audio and text can be omitted while building a draft. To publish a normal story page, add its narration text and audio and sync word timings in the editor. Cover/ending voice-over is optional. Imported audio/video is processed automatically by the media worker; wait for it to finish before syncing/publishing. The importer does not call ElevenLabs or spend generation/alignment credits.

If you already have word timings, put `timings` inside narration:

```json
[{ "index": 0, "text": "Hello", "offset": 0, "startMs": 0, "endMs": 700 }]
```

`index` is the zero-based word number, `offset` is its character offset in the narration text, and times are milliseconds. Audio duration is detected automatically. Supplied timings are checked by the normal publication rules; otherwise use **Sync audio with text** after processing.

## Music and sound effects

Story-level `music` plays throughout the story; pages may override it:

```json
{ "file": "sounds/background.mp3", "name": "Gentle Forest", "volume": 0.2, "loop": true, "duck": true, "fadeMs": 400 }
```

`duck` lowers music during narration. Volumes range from 0 to 1. Used music and effects are added to their admin libraries with the given name (or filename when no name is supplied).

A page's `effects` array may contain:

```json
{ "file": "sounds/knock.wav", "name": "Door Knock", "atMs": 2000, "volume": 0.5, "animation": true, "durationMs": 0 }
```

`atMs` is when the effect plays. `animation: true` ties the cue to the illustration animation; false uses the page timeline. Duration 0 uses the existing default behavior.

## Additional languages

At story level, add `translations` with metadata:

```json
[{ "language": "ka", "title": "სათაური", "description": "აღწერა" }]
```

Each page can have its own `translations` array:

```json
[{ "language": "ka", "text": "ტექსტი", "audio": "narration/ka/page_01.mp3", "delayMs": 0 }]
```

An optional `illustration` overrides the image/video for that language. Story translations can also override `cover` and `thumbnail`. Do not repeat the default language in translations. Complete every configured language before publishing.

## Quiz

`quiz` contains up to 50 questions, shown in array order. Answers are shuffled by the player. Supply 2–6 answers with exactly one marked `correct: true`, or an empty answers array for an open-ended question. The quiz currently uses the same text in every story language.

```json
[
  { "question": "Who knocked?", "answers": [
    { "text": "The wolf", "correct": true },
    { "text": "The rabbit", "correct": false }
  ], "explanation": "The wolf knocked on the door." },
  { "question": "What would you do?", "answers": [] }
]
```

## Limits and import behavior

- Maximum ZIP: 150 MB. Maximum uncompressed contents: 300 MB. Maximum file: 150 MB. Up to 1,000 ZIP entries; `story.json` up to 2 MB.
- Normal ZIP compression only; no encrypted, multipart, ZIP64 or symbolic-link archives.
- Supported media: PNG/JPG/WebP, MP4 video, MP3/WAV/M4A audio.
- Only referenced files are imported. Repeated references to a file reuse one imported asset.
- All referenced paths and images are checked before import. Audio/video decoding is checked by background processing.
- Import always creates a draft. It does not publish, replace existing stories or generate missing content.
- If import fails, it attempts to remove only records created by that import; existing library content is preserved. Cleanup errors are reported and logged.
- Server/reverse-proxy request limits may be lower than 150 MB; use smaller packages if your host rejects the upload.
