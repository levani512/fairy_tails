import type { Story } from '../../../packages/shared/src';

type Revision = Pick<Story, 'id' | 'updatedAt'>;
type Entry = { expires: number; story: Promise<Story | undefined> };

// Only cache validated story data. The caller checks publication and revision
// in the database on every request, then applies the current access policy.
// Signed URLs, session data and access decisions never enter this cache.
export class StoryCache {
  private entries = new Map<string, Entry>();

  constructor(
    private capacity = 64,
    private ttlMs = 60_000,
  ) {}

  async load(
    revisions: Revision[],
    fetchBatch: (ids: string[]) => Promise<Story[]>,
  ) {
    const now = Date.now();
    const missing: string[] = [];
    const keys = revisions.map(({ id, updatedAt }) => {
      const key = JSON.stringify([id, updatedAt]);
      const entry = this.entries.get(key);
      if (!entry || entry.expires <= now) missing.push(id);
      return key;
    });
    // Multiple asset requests can arrive while the initial batch is loading.
    const batch = missing.length
      ? fetchBatch(missing).then(
          (stories) => new Map(stories.map((s) => [s.id, s])),
        )
      : undefined;
    const jobs = keys.map((key, i) => {
      const { id, updatedAt } = revisions[i];
      const existing = this.entries.get(key);
      if (existing && existing.expires > now) {
        this.entries.delete(key);
        this.entries.set(key, existing);
        return existing.story;
      }
      const story = batch!.then((rows) => rows.get(id));
      this.entries.set(key, { story, expires: now + this.ttlMs });
      const discard = () => {
        if (this.entries.get(key)?.story === story) this.entries.delete(key);
      };
      void story.then((row) => {
        if (
          !row ||
          row.status !== 'published' ||
          row.updatedAt !== updatedAt ||
          !Object.keys(row.translations).length
        )
          discard();
      }, discard);
      return story;
    });
    while (this.entries.size > this.capacity)
      this.entries.delete(this.entries.keys().next().value!);
    const stories = await Promise.all(jobs);
    return stories.filter((s): s is Story => s?.status === 'published');
  }
}
