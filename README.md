# FairyTails

FairyTails is a children's story library with a Payload CMS, PostgreSQL and an Expo reader. The maintained reader is the **web app**. The [Android WebView test build](docs/ANDROID_TEST_BUILD.md) packages that same interface and supports a separate staging installation. The earlier native player and Unity integration are experimental. Payments and production Unity subscription verification remain unfinished.

- [Editorial recovery](docs/EDITORIAL_RECOVERY.md) covers interrupted narration batches, media processing and backups.
- [Family data and recovery](docs/PRIVACY.md) describes device storage, account sync, removal and recovery. See [Parental Center](docs/PARENTAL_CENTER.md) for provider setup.
- [Wi-Fi testing](docs/WIFI_TESTING.md) covers local iPhone and iPad access. Database contents, uploaded media and secrets stay outside Git.
- [Original implementation notes](IMPLEMENTATION_STATUS.md) describe the initial release.

## Resume an existing local workspace

Run `pnpm dev` from the repository root. It starts the local database on port 55432 if needed, then the [admin panel](http://localhost:3000/admin), one media processor and the [lobby](http://localhost:8081). Stop separately started backend, frontend and worker processes first. Ctrl+C stops the services started by this command. An independently started database stays running.

Keep existing data and environment files. Skip the first-time migration and seed commands when the database is already initialized.

## Requirements

- Node 24.22.1+ recommended by current Payload documentation; builds in this workspace also passed on Node 24.21.0.
- PNPM 11.25.0 (`corepack enable`, then `corepack prepare pnpm@11.25.0 --activate`, if Corepack is installed).
- PostgreSQL 17+ through Docker, an existing server, or the optional workspace-local runtime below.
- Demo narration is generated locally with eSpeak NG; no external credentials are required. Windows System.Speech is an optional English voice alternative (`./scripts/narrate.ps1`). See [demo asset notes](docs/DEMO_ASSETS.md).

## First setup (PowerShell, repository root)

```powershell
pnpm install
node scripts/setup.mjs --embedded
node scripts/local-db.mjs
```

Keep the database terminal running. The optional embedded runtime binds **127.0.0.1:55432**, uses UTF-8, and keeps its data in `.local/postgres-utf8`. It does not install a system service. Ctrl+C stops it. Its npm wrapper is a development-only beta dependency; use managed PostgreSQL for production.

In a second terminal:

```powershell
pnpm --filter @fairytails/cms migrate
pnpm demo:assets
pnpm seed
pnpm dev:cms
```

`setup.mjs` generates a random local Payload secret and preserves existing environment files. No admin password is seeded. Open **http://localhost:3000/admin**, create the first administrator with your own email/password, then sign in. The smoke test uses and removes its own temporary admin.

In a third terminal:

```powershell
pnpm dev:web
```

Open **http://localhost:8081**. The client talks to the CMS at port 3000. Use `pnpm --filter @fairytails/media start` in another terminal for pending local audio/video processing. Only one worker should run against the local queue. Stop each development process with Ctrl+C.

### Importing a story ZIP

Open **Admin → Stories → Upload story ZIP**. The panel links to the [ZIP creation guide](apps/cms/public/story-zip-guide.md) and a downloadable [story.json template](apps/cms/public/story-template.json). Check the ZIP, review its summary, then import it as a new draft. Media processing runs in the background; review narration timings before publishing. Existing stories are never overwritten.

The local integration check runs with `node --import tsx src/story-import-smoke.ts` from `apps/cms` while the backend is running. It creates and removes its own temporary administrator, draft and media.

### Docker alternative

Run `node scripts/setup.mjs` without `--embedded`, then `docker compose up -d`. The example database URL uses port 5432. If configuration already exists, change `apps/cms/.env` to the Docker URL yourself. Stop dependencies with `docker compose down` (the named database volume persists). Never use a development database password for a public deployment.

### Environment

CMS (`apps/cms/.env`): `DATABASE_URL`, random `PAYLOAD_SECRET`, `SERVER_URL`, `CLIENT_ORIGIN`. Optional `DEV_COUNTRY=US|ES|...` and `DEV_PREMIUM=true|false` are server-side development settings; restart the CMS after changing them. Production ignores both and is Free-only. `DEFAULT_COUNTRY` selects the deployment's trusted default region until a session/storefront resolver is integrated.

Client (`apps/client/.env`): `EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1`. For a physical device, use the development machine's LAN hostname/address and deliberately bind the CMS to that interface. These public variables must never contain secrets.

S3/R2: see `apps/cms/.env.example`. Configure a **private** bucket, permitted client origins for GET/Range, and the server's credentials. Uploads use Payload's storage adapter; authorized delivery redirects to 120-second signed URLs. The bundled worker requires a shared local media directory and rejects S3 storage. See the [worker notes](docs/EDITORIAL_RECOVERY.md) before deploying. Local development requires no cloud account.

## Optional native development (experimental)

```powershell
pnpm dev:mobile
pnpm --filter @fairytails/client android
# On a Mac with Xcode:
pnpm --filter @fairytails/client ios
```

Use a development build compatible with Expo SDK 58, not an arbitrary installed Expo Go version. Android requires a configured SDK/emulator or device; iOS requires macOS/Xcode. Native builds and actual Unity WebViews were not tested in this delivery.

## Verification

```powershell
pnpm test
pnpm typecheck
pnpm lint
pnpm build:web
pnpm --filter @fairytails/cms build
# With the seeded database and CMS running:
cd apps/cms
pnpm exec tsx src/smoke.ts
```

Production web output is `apps/client/dist`. For local testing of that output, run `pnpm demo:web`. The service worker caches the app shell; download a story explicitly before disconnecting. Its verified media is served from Blob URLs on web, including seekable video. To test the separate fixture API without a CMS, set the client API URL to `http://localhost:3001/api/v1`, rebuild, and run `pnpm demo`. **That fixture server exposes original demonstration media publicly and must not be deployed.**

## Demonstration scenarios

- Twelve records test 10-item pagination; all reuse an original five-page story in English, Spanish and Georgian with different covers/titles. They are fixtures, not twelve unique finished books. Synthetic narration is functional test audio, not publication-quality voice acting.
- “Rabbit's Little Garden” is Premium by default, Free in the US, Premium in Spain. The Spanish region excludes the twelfth story.
- Other Premium stories reject direct manifests for Free readers. Open For grown-ups, answer the gate (24), and use Test Premium / Test Free plus country/channel controls. The server issues a signed 30-minute development session; refresh resets it. Production disables this endpoint and controls.
- All three story languages include narration and timings; the five-page fixture includes animation, music, chime, transitions and completion. Story language is separate from navigation language. Some secondary UI strings still need translation.
- Save a favorite, reload, and open Favorites. Download a story, stop both web/API servers after caching the app shell, reload its route, and navigate all five pages.

## Structure

```text
apps/cms              Payload/Next admin, content API, migrations, seed/smoke scripts
apps/client           Expo Router app, shared reader, native/web storage adapters
packages/shared       Runtime schemas and domain models
packages/access       Regional visibility and entitlement decisions
packages/api-client   Typed client transport
packages/story-player Timing and cue logic
packages/asset-manager Verified downloads and prioritized preloading
workers/media         Local background FFmpeg worker, optional provider contracts
integrations/unity    Versioned bridge types and plugin-neutral C# example
scripts               Local database, demo generation, preview server
tests                 Domain, access, playback, and download tests
docs                  API and operational notes
```

### Where to make changes

| Area | Entry point | Related code |
| --- | --- | --- |
| Lobby | [Home route](apps/client/app/index.tsx) | [Catalog, filters, downloads and story details](apps/client/src/features/lobby) |
| Story reader | [Player](apps/client/src/Player.tsx) | [Loading, reading progress, page turns, narration and playback](apps/client/src/features/reader) |
| Quiz | [StoryQuiz](apps/client/src/StoryQuiz.tsx) | [Question order, answer feedback and attempt recording](apps/client/src/features/quiz/useQuizSession.ts) |
| Parental Center | [ParentCenter](apps/client/src/ParentCenter.tsx) | [Parent gate, account, child editor and progress](apps/client/src/features/family) |
| Admin | [Collection registration](apps/cms/src/collections.ts) | [Collection definitions, field builders and publication hooks](apps/cms/src/collections) |
| Content API | [Story conversion](apps/cms/src/content.ts) | [Media resolution, summaries, manifests and delivery URLs](apps/cms/src/content) |

The [reader](apps/client/src/StoryDesign.css) and [quiz](apps/client/src/QuizDesign.css) import their web styles in cascade order. Both use the same [colors and fonts](apps/client/src/designTokens.css). Check layout changes in portrait and landscape for both phone and tablet.

See [ARCHITECTURE.md](ARCHITECTURE.md), [CONTENT_WORKFLOW.md](CONTENT_WORKFLOW.md), and [docs/API.md](docs/API.md).
