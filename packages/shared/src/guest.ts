import { z } from 'zod';
const guestSchema = z.object({
  id: z.string(),
  favorites: z.array(z.string()),
  progress: z.record(z.string(), z.number().int().nonnegative()),
  inProgress: z.array(z.string()).optional(),
  completed: z.array(z.string()),
});
export type Guest = z.infer<typeof guestSchema>;

// Newest first. Old profiles only recorded page numbers and story-wide finishes.
export function unfinishedKeys(reader: Guest) {
  return (
    reader.inProgress ??
    Object.keys(reader.progress)
      .filter(
        (key) => !reader.completed.includes(key.slice(0, key.lastIndexOf(':'))),
      )
      .reverse()
  );
}

export function bookmark(
  reader: Guest,
  id: string,
  language: string,
  page: number,
  completed: boolean,
): Guest {
  const key = `${id}:${language}`;
  const remaining = unfinishedKeys(reader).filter((item) => item !== key);
  return {
    ...reader,
    progress: { ...reader.progress, [key]: page },
    inProgress: completed ? remaining : [key, ...remaining],
    completed:
      completed && !reader.completed.includes(id)
        ? [...reader.completed, id]
        : reader.completed,
  };
}
export interface GuestStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}
/** Serializes local profile mutations, including quick repeated taps. */
export class GuestRepository {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(
    private storage: GuestStorage,
    private createId: () => string,
  ) {}
  private async read(): Promise<Guest> {
    const raw = await this.storage.get('guest');
    if (raw) {
      try {
        return guestSchema.parse(JSON.parse(raw));
      } catch {
        await this.storage.set('guest-recovery', raw);
      }
    }
    const guest: Guest = {
      id: this.createId(),
      favorites: [],
      progress: {},
      completed: [],
    };
    await this.storage.set('guest', JSON.stringify(guest));
    return guest;
  }
  private serial(task: () => Promise<Guest>) {
    const next = this.queue.then(task);
    this.queue = next.catch(() => {});
    return next;
  }
  update(change: (guest: Guest) => Guest) {
    return this.serial(async () => {
      const guest = guestSchema.parse(change(await this.read()));
      await this.storage.set('guest', JSON.stringify(guest));
      return guest;
    });
  }
  load() {
    return this.serial(() => this.read());
  }
  toggleFavorite(id: string) {
    return this.update((g) => ({
      ...g,
      favorites: g.favorites.includes(id)
        ? g.favorites.filter((x) => x !== id)
        : [...g.favorites, id],
    }));
  }
  recordProgress(
    id: string,
    language: string,
    page: number,
    completed = false,
  ) {
    return this.update((g) => bookmark(g, id, language, page, completed));
  }
}
