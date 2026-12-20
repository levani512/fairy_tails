import {
  type Asset,
  type Manifest,
} from '../../../../packages/shared/src/index';

export function deliveryManifest(
  m: Manifest,
  base: string,
  ticket?: (a: Asset) => string,
) {
  const copy = structuredClone(m);
  const asset = (a: Asset) => {
    a.url = `${base}/assets/${a.id}?story=${encodeURIComponent(m.id)}&language=${m.language}&hash=${a.hash}`;
    if (ticket) a.url += `&ticket=${encodeURIComponent(ticket(a))}`;
  };
  for (const p of copy.pages) {
    [
      p.illustration,
      p.video,
      p.poster,
      p.narration,
      p.music?.asset,
      ...p.effects.map((e) => e.asset),
    ]
      .filter(Boolean)
      .forEach((a) => asset(a!));
  }
  if (copy.music) asset(copy.music.asset);
  if (copy.cover) asset(copy.cover);
  return copy;
}
