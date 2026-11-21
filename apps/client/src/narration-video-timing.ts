/** Video starts late enough to finish with narration; durations are milliseconds. */
export function illustrationStartMs(narrationMs: number, videoMs: number) {
  return Math.max(0, narrationMs - videoMs);
}
export const AUTO_PAGE_PAUSE_MS = 1000;
