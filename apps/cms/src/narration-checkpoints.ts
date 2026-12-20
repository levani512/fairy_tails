import { createHash } from 'node:crypto';
import type { Payload } from 'payload';
import { z } from 'zod';
import { withClaim } from './work-claim';

export const batchSchema = z.object({
  storyId: z.coerce.number().int().positive(),
  pageId: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
  language: z.enum(['en', 'es', 'ka']),
  previousAudioId: z.string().max(100).default(''),
});
type Batch = z.infer<typeof batchSchema>;

export function narrationKey(
  batch: Batch,
  action: 'generate' | 'sync',
  text: string,
  source: string,
) {
  const revision = createHash('sha256')
    .update(
      JSON.stringify([
        batch.pageId,
        batch.language,
        text,
        source,
        batch.previousAudioId,
      ]),
    )
    .digest('hex');
  return (
    'fairytails:narration:' + batch.storyId + ':' + action + ':' + revision
  );
}

// Store only completed results. Failed requests and expired claims are retryable.
// A retry reads the recorded media even if the original tab never received it.
export async function resumeNarration<T extends object>(
  payload: Payload,
  key: string,
  produce: () => Promise<T>,
  valid?: (value: T) => Promise<boolean>,
): Promise<T> {
  const result = await withClaim(payload, key, async () => {
    const cached = await payload.kv.get<T>(key);
    if (cached && (!valid || (await valid(cached)))) return cached;
    const value = await produce();
    await payload.kv.set(key, value);
    return value;
  });
  if (!result)
    throw new Error(
      'This page is already processing. Please try again in a moment.',
    );
  return result;
}
