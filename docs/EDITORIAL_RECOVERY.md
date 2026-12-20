# Protecting story work

## Interrupted bulk narration

Save the story first to establish stable page IDs. Use **Generate and sync all pages** with the desired voice. The server records completed generation and timing results separately from the story in PostgreSQL. Closing a tab stops the remaining queue. Reopen the same story, select the same voice, and run the same command again. Leave **Skip pages that already have narration audio** checked for a normal retry. If the batch was replacing existing clips, use the same replacement setting for the unfinished pages.

- Saved results belong to one story, page ID, language and exact input. A change of text, voice, model or previous audio can require new generation. Page order does not affect matching.
- If the recording is already assigned and only the timing failed, **Sync audio with text for all** retries alignment. When a provider quota is exhausted, restore quota before retrying. A charge may still be repeated if the provider completed a request but the server failed before it could persist the result.
- Inspect the assignment and use **Save**. Neither the checkpoint nor a retry publishes a story. Unsaved text edits and other form changes still need saving. Changing a published story to Draft removes it from the public lobby.
- Processing failures identify the affected language, page and Media record. Look up the same ID in worker logs and inspect the Media record privately. A missing or deleted recording may require another paid request.

## Media worker

Run one worker with the CMS against the same PostgreSQL database and persistent media directory. Both `pnpm dev` and the production startup script already launch it. The encoder reads local files. S3 and multiple independently mounted replicas are unsupported for processing.

A pending record is claimed for five minutes using database time. The worker renews the claim before saving intermediate results and before publishing the processed file. A restarted worker waits for the previous lease to expire. Each attempt has its own scratch files and can reuse a saved original backup and completed poster. The worker rechecks status and source hash before committing. Successful jobs remove the checkpoint. A normal encoding failure stays in Error for investigation. The existing recovery for backup permission errors runs once at startup.

Completed narration checkpoints include references to Media and word timings with their source text. They have no automatic expiry. Include them when planning editorial data retention or deleting a story permanently.

Back up PostgreSQL, including `payload_kv`, and the complete media directory, including originals, together. Keep a restore test separate from live data. Orphaned scratch files from a terminated encoder can be removed with the worker stopped. Do not remove original uploads or the database as part of cache cleanup.
