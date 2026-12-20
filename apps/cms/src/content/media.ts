import type { Payload } from 'payload';
import { type Asset } from '../../../../packages/shared/src/index';
import type { Story as PayloadStory } from '../payload-types';

export function storyMedia(payload: Payload) {
  const resolve = async (
    value: PayloadStory['defaultCover'] | string,
  ): Promise<Asset | undefined> => {
    if (!value) return undefined;
    const m =
      typeof value === 'object'
        ? value
        : await payload.findByID({
            collection: 'media',
            id: value,
            overrideAccess: true,
          });
    return {
      id: String(m.id),
      url: `/api/v1/assets/${m.id}`,
      hash: m.hash ?? '',
      bytes: m.filesize ?? 0,
      mime: m.mimeType ?? '',
      ready: m.processing === 'ready',
    };
  };
  const music = async (m: PayloadStory['music']) =>
    m?.asset
      ? {
          asset: (await resolve(m.asset))!,
          volume: m.volume ?? 0.2,
          loop: m.loop ?? true,
          duck: m.duck ?? true,
          fadeMs: m.fadeMs ?? 400,
        }
      : undefined;

  const effects = async (items: PayloadStory['coverPage']['effects']) =>
    Promise.all(
      (items ?? []).map(async (e) => ({
        ...e,
        durationMs: e.durationMs || undefined,
        asset: await resolve(e.asset),
      })),
    );
  return { resolve, music, effects };
}
export type StoryMedia = ReturnType<typeof storyMedia>;
