/** Refresh derived durations even when a save only changes the story status. */
export async function refreshNarrationDurations(doc: any, req: any) {
  const durations = new Map<string, number>();
  for (const page of [doc.coverPage, ...(doc.pages ?? []), doc.endPage].filter(Boolean)) {
    for (const narration of [page.defaultNarration, ...(page.translations ?? [])]) {
      if (!narration) continue;
      const id = narration.narration?.id ?? narration.narration;
      if (!id) {
        narration.durationMs = 0;
        continue;
      }
      if (!durations.has(String(id))) {
        const media = await req.payload.findByID({ collection: 'media', id, depth: 0, req });
        durations.set(String(id), media.processing === 'ready' ? Math.round(media.durationMs ?? 0) : 0);
      }
      narration.durationMs = durations.get(String(id));
    }
  }
}
