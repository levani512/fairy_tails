import type { Payload } from 'payload';
import type { Media } from '../../../apps/cms/src/payload-types';
import { withClaim } from '../../../apps/cms/src/work-claim';
import { processMedia } from './process';

export async function runPendingMedia(
  payload: Payload,
  id: number,
  cms: string,
  process = processMedia,
) {
  return withClaim(payload, 'media:' + id, async (renew) => {
    const pending = async () => {
      const job: Media | null = await payload.findByID({
        collection: 'media',
        id,
        depth: 0,
        disableErrors: true,
      });
      return job?.processing === 'pending' ? job : undefined;
    };
    // The poll result may have been claimed and completed before we got here.
    const job = await pending();
    if (!job) return false;
    const checkpoint = 'fairytails:media:' + id + ':' + job.hash;
    const ensureCurrent = async () => {
      if (!(await renew()) || (await pending())?.hash !== job.hash)
        throw new Error('Media claim expired.');
    };
    try {
      await process(payload, job, cms, checkpoint, ensureCurrent);
    } catch (error) {
      // Never replace a completed record after a timeout or a lost lease.
      if ((await renew()) && (await pending())?.hash === job.hash) {
        await payload.update({
          collection: 'media',
          id,
          data: { processing: 'error', processingError: String(error) },
        });
        console.error('Processing failed for media ' + id);
      }
      return false;
    }
    await payload.kv.delete(checkpoint);
    return true;
  });
}
