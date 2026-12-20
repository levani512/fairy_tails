# Family data and recovery

This describes the current implementation for maintainers. Review the [parent account setup](PARENTAL_CENTER.md) before enabling a provider.

## What is saved

| Use | Data | Location |
| --- | --- | --- |
| Reading without a profile | Anonymous guest ID, favorites, reading positions by story and language, completion and reading order | Browser or app storage |
| Device profiles | Profile ID, nickname, icon, integer age, interests, language, favorites, bookmarks, quiz attempts and active child selection | Local family storage |
| Signed-in profiles | Profile fields and history, account identity from Google or Apple, verified email if provided, hashed session token and expiry | Local account cache and PostgreSQL. Active child selection stays local. |
| Quiz attempts | Attempt and child IDs, story ID and title, language, time, questions, selected answers and correctness | Local profile history and, for account profiles, the signed-in parent's history |
| Offline library | Downloaded stories, media and local caches | This browser or app, shared across profiles on the device |

Reading requires no account. The app does not request exact birth dates or precise location and has no advertising SDK, public child profiles, child messaging or purchase flow. Media links carry short-lived access tokens. Redact their query strings from infrastructure logs.

The arithmetic gate discourages accidental access. It does not verify parental consent. Google and Apple sign-in are optional and depend on server configuration. Check the booleans at `/api/parent/config` for each deployment. On December 20, 2026, the local and Render endpoints reported Google and Apple disabled. No provider credentials are required for device profiles.

## Sync and retention

- Device-only profiles are copied to an account only through **Copy device profiles to account**. Copying leaves the device copy in place. A quiz belongs to the profile selected when it began. Unfinished quizzes are excluded.
- Local writes finish independently of network sync. The client stores pending changes and a last-synced snapshot for each account profile. Retry through **Sync progress** after reconnecting. The server merges edits against that snapshot and uses a profile revision to detect concurrent saves. Conflicts on the same profile field favor the incoming edit. Competing bookmarks favor completion and the furthest page. Quiz IDs prevent duplicate attempts on retry.
- The family endpoint returns up to 100 profiles and 10,000 recent quiz attempts. Larger histories require pagination for a complete recovery. The server issues 30-day sessions. Sign-out revokes the current session and removes the cached account pointer. It leaves account data on the server and a separate account cache on the device. Signing out does not erase saved downloads or local profiles. A shared device may still contain personal data.
- There is no automatic expiry for family records or attempt history. Session expiry blocks access but does not guarantee deletion of expired rows. Infrastructure and backup retention depend on the operator. Keep query strings, tokens, email addresses and quiz payloads out of request logs.

## Removal and recovery

Remove a favorite or a download using its existing control. Clearing site data or app storage also erases unsynced edits, guest data, local profiles, cached account data and downloads on that device. Device-only data cannot be recovered from the server. Verify sync from another signed-in browser before clearing the original. Sign in with the original provider to recover server records.

Account deletion and selective child deletion require operator assistance. Verify ownership, stop synchronization on all associated devices, revoke sessions and remove the matching quiz attempts and profiles before removing the account. Clear local account caches on those devices to prevent reimport. Include backups in the retention process. The app does not offer a self-service account deletion or backup restoration flow. Restore PostgreSQL and media together in an isolated environment and verify ownership and counts before any recovery to a live system.

These are implementation notes. Consent, retention periods, removal procedures and privacy notices need a separate review before public distribution.
