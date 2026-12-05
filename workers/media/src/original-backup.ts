import { copyFile, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { basename, resolve } from 'node:path';

export async function backupOriginal(input: string, mediaDirectory: string, id: string | number) {
  const filename = `${id}-${randomUUID()}-${basename(input)}`;
  try {
    await mkdir(resolve(mediaDirectory, 'originals'), { recursive: true });
    await copyFile(input, resolve(mediaDirectory, 'originals', filename), constants.COPYFILE_EXCL);
    return filename;
  } catch (error) {
    if (!['EACCES', 'EPERM'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    // Older transferred backup directories may belong to another OS user.
    // Preserve the original in the writable upload directory without touching
    // existing files or weakening permissions on the old directory.
    const fallback = `original-${filename}`;
    await copyFile(input, resolve(mediaDirectory, fallback), constants.COPYFILE_EXCL);
    return `../${fallback}`;
  }
}

export function isBackupPermissionFailure(message: unknown) {
  return typeof message === 'string' && /EACCES|EPERM/.test(message)
    && /copyfile|mkdir/.test(message) && /[\\/]media[\\/]originals(?:[\\/]|['"]|$)/.test(message);
}
