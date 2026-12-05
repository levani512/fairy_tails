import { expect, it, vi } from 'vitest';
import { refreshNarrationDurations } from '../apps/cms/src/narration-duration';

it('refreshes imported zero durations on a status-only save, including bookends and languages', async () => {
  const original = {
    pages: [{ defaultNarration: { narration: 7, durationMs: 0 }, translations: [{ narration: 7, durationMs: 0 }] }],
    coverPage: { defaultNarration: { narration: 7, durationMs: 0 } },
  };
  const merged = { ...original, status: 'published' };
  const findByID = vi.fn(async () => ({ processing: 'ready', durationMs: 4567 }));
  await refreshNarrationDurations(merged, { payload: { findByID } });
  expect(merged.pages[0].defaultNarration.durationMs).toBe(4567);
  expect(merged.pages[0].translations[0].durationMs).toBe(4567);
  expect(merged.coverPage.defaultNarration.durationMs).toBe(4567);
  expect(findByID).toHaveBeenCalledTimes(1);
});

it('does not preserve stale durations for processing or removed audio', async () => {
  const doc = { pages: [{ defaultNarration: { narration: 9, durationMs: 3000 } }, { defaultNarration: { durationMs: 3000 } }] };
  await refreshNarrationDurations(doc, { payload: { findByID: async () => ({ processing: 'pending', durationMs: 3000 }) } });
  expect(doc.pages.map(p => p.defaultNarration.durationMs)).toEqual([0, 0]);
});
