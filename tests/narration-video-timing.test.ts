import { expect, it } from 'vitest';
import { illustrationStartMs, AUTO_PAGE_PAUSE_MS } from '../apps/client/src/narration-video-timing';

it('delays a shorter video so its end matches narration', () => {
  expect(illustrationStartMs(12000, 5000)).toBe(7000);
  expect(illustrationStartMs(12000, 12000)).toBe(0);
});
it('starts longer videos immediately and advances after one second', () => {
  expect(illustrationStartMs(5000, 12000)).toBe(0);
  expect(AUTO_PAGE_PAUSE_MS).toBe(1000);
});
