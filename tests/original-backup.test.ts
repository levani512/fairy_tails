import { afterEach, expect, it, vi } from 'vitest';
import { resolve } from 'node:path';
import { constants } from 'node:fs';
import { backupOriginal, isBackupPermissionFailure } from '../workers/media/src/original-backup';
import { copyFile, mkdir } from 'node:fs/promises';
vi.mock('node:fs/promises', () => ({ copyFile: vi.fn(), mkdir: vi.fn() }));
afterEach(() => vi.resetAllMocks());

it('preserves the original in the writable media root when the old backup directory rejects writes', async () => {
  vi.mocked(copyFile).mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'EACCES' }));
  const filename = await backupOriginal('/uploads/audio.wav', '/uploads', 124);
  expect(filename).toMatch(/^\.\.\/original-124-/);
  expect(copyFile).toHaveBeenLastCalledWith('/uploads/audio.wav', resolve('/uploads/originals', filename), constants.COPYFILE_EXCL);
});
it('also handles permission failure creating the original directory', async () => {
  vi.mocked(mkdir).mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'EPERM' }));
  expect(await backupOriginal('/uploads/audio.wav', '/uploads', 124)).toMatch(/^\.\.\/original-/);
});
it('does not hide missing source files or other IO failures', async () => {
  vi.mocked(copyFile).mockRejectedValueOnce(Object.assign(new Error('missing'), { code: 'ENOENT' }));
  await expect(backupOriginal('/uploads/audio.wav', '/uploads', 124)).rejects.toThrow('missing');
  expect(copyFile).toHaveBeenCalledTimes(1);
});
it('retries only backup permission failures', () => {
  expect(isBackupPermissionFailure("Error: EACCES: permission denied, copyfile '/media/a.wav' -> '/opt/render/project/src/apps/cms/media/originals/124-a.wav'")).toBe(true);
  expect(isBackupPermissionFailure('FFmpeg failed (1)')).toBe(false);
  expect(isBackupPermissionFailure("EACCES copyfile '/other/file'")).toBe(false);
});
