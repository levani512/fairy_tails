import { afterEach, expect, it, vi } from 'vitest';
import { shareApp } from '../apps/client/src/share-app.web';

afterEach(() => vi.unstubAllGlobals());
it('opens native Android sharing without navigating to an external app URL', async () => {
  const assign = vi.fn();
  vi.stubGlobal('navigator', { userAgent: 'WebView FairyTailsAndroid/1' });
  vi.stubGlobal('window', { location: { assign } });
  await shareApp();
  expect(assign).toHaveBeenCalledWith('fairytails://share-app');
});
it('shares the app link, not the current story or localhost', async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { userAgent: 'Safari', share });
  await shareApp();
  expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: 'FairyTails', url: 'https://fairy-tails-1.onrender.com' }));
});
it('does not show an error when sharing is cancelled', async () => {
  const prompt = vi.fn();
  vi.stubGlobal('navigator', { userAgent: 'Safari', share: vi.fn().mockRejectedValue(Object.assign(new Error('Cancelled'), {name: 'AbortError'})) });
  vi.stubGlobal('window', { prompt });
  await shareApp();
  expect(prompt).not.toHaveBeenCalled();
});
it('copies the public link when native browser sharing is unavailable', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { userAgent: 'Browser', clipboard: { writeText } });
  vi.stubGlobal('window', { alert: vi.fn() });
  await shareApp();
  expect(writeText).toHaveBeenCalledWith('https://fairy-tails-1.onrender.com');
});
