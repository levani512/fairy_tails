export const narrationId = (value: any) => String(value?.id ?? value ?? '');
export type NarrationTarget = {
  id: string;
  label: string;
  text: string;
  audioId: string;
  voiceId?: string;
};

export function narrationTargets(
  pages: any[],
  mode: 'generate' | 'sync',
  skipExisting: boolean,
) {
  const skipped: string[] = [];
  const targets: NarrationTarget[] = [];
  pages.forEach((page, index) => {
    const label = `Page ${index + 1}${page.name ? ` — ${page.name}` : ''}`;
    const n = page.defaultNarration ?? {};
    if (!page.id)
      throw new Error('Save the story first so every page has a stable ID.');
    if (!n.text?.trim()) {
      skipped.push(`${label}: no narration text.`);
      return;
    }
    const audioId = narrationId(n.narration);
    if (mode === 'generate' && skipExisting && audioId) {
      skipped.push(`${label}: already has audio.`);
      return;
    }
    if (mode === 'sync' && !audioId) {
      skipped.push(`${label}: no audio selected.`);
      return;
    }
    targets.push({
      id: String(page.id),
      label,
      text: n.text,
      audioId,
      voiceId: n.voiceId ?? undefined,
    });
  });
  return { targets, skipped };
}

// Locate by stable ID after reordering; never assign a result to a different or edited page.
export function currentNarrationTarget(pages: any[], target: NarrationTarget) {
  const index = pages.findIndex((p) => String(p.id) === target.id);
  const n = pages[index]?.defaultNarration;
  if (
    index < 0 ||
    n?.text !== target.text ||
    (n?.voiceId ?? undefined) !== target.voiceId ||
    narrationId(n?.narration) !== target.audioId
  )
    throw new Error(
      'Page text, voice or audio changed, or the page was removed. Run again for its current content.',
    );
  return index;
}
