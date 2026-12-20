import type { Manifest } from '../../../packages/shared/src';
import { recordReading, syncFamily } from './family-store';

// A session belongs to a story, never to a quiz opened from the lobby.
export function readingSession(id: string, language: string) {
  let last:
    { page: number; complete: boolean; saved: Promise<void> } | undefined;

  function checkpoint(page: number, complete: boolean) {
    if (last?.page === page && last.complete === complete) return last.saved;
    const saved = recordReading(id, language, page, complete)
      .then(() => {})
      .catch(() => {
        // Allow a retry on exit, but never trap a reader in the player.
        if (last?.saved === saved) last = undefined;
      });
    last = { page, complete, saved };
    return saved;
  }

  function flush() {
    if (last) void last.saved.then(syncFamily).catch(() => {});
  }

  return {
    checkpoint,
    flush,
    async exit(page: number, complete: boolean) {
      await checkpoint(page, complete);
      flush();
    },
  };
}

export function readingPage(
  manifest: Manifest | undefined,
  index: number,
  quizOnly: boolean,
) {
  if (quizOnly || !manifest?.pages[index]) return;
  return { index, complete: manifest.pages[index].kind === 'end' };
}
