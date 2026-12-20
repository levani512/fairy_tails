import { useEffect, useState, useCallback, useRef } from 'react';
import type {
  Preview,
  Language,
} from '../../../../../packages/shared/src/index';
import { api } from '../../api';
import { refreshDownloadedStories } from '../../download-updates';
import { downloads, metadata, type Guest } from '../../storage';
import { ApiError } from '../../../../../packages/api-client/src/index';
import { loadReader } from '../../family-store';

async function downloadBadges(items: Preview[], language: Language) {
  const index = await metadata.get('download-index').catch(() => null);
  if (!index) return {};
  try {
    const saved = new Set<string>(JSON.parse(index));
    return Object.fromEntries(
      await Promise.all(
        items
          .filter((item) => saved.has(downloads.key(item.id, language)))
          .map(async (item) => {
            const record = await downloads
              .status(item.id, language, item.updatedAt)
              .catch(() => null);
            return [item.id, record?.state ?? 'not-downloaded'] as const;
          }),
      ),
    );
  } catch {
    return {};
  }
}

export function useCatalog(
  language: Language,
  tab: string,
  guest: Guest | undefined,
  setStates: (states: Record<string, string>) => void,
) {
  const [items, setItems] = useState<Preview[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const generation = useRef(0);
  const scannedDownloads = useRef(false);
  const catalogRequest = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    const gen = ++generation.current;
    catalogRequest.current?.abort();
    const controller = new AbortController();
    catalogRequest.current = controller;
    let fresh: Preview[] = [];
    setStates({});
    setLoading(true);
    setError('');
    const cacheKey = `catalog:${language}:${tab}${tab === 'favorites' ? `:${guest?.id ?? 'guest'}` : ''}`;
    let hasCached = false;
    let freshPublished = false;
    try {
      const saved = await metadata.get(cacheKey);
      if (gen !== generation.current) return;
      if (saved) {
        const cached = JSON.parse(saved) as Preview[];
        const rows =
          tab === 'favorites'
            ? cached.filter((row) => guest?.favorites.includes(row.id))
            : cached;
        hasCached = rows.length > 0;
        setItems(rows);
        setLoading(false);
        void downloadBadges(rows, language).then((badges) => {
          if (gen === generation.current && !freshPublished) setStates(badges);
        });
      } else setItems([]);
    } catch {
      /* Continue with the server if cached data cannot be read. */
    }
    if (gen !== generation.current) return;
    api.language = language;
    try {
      let next: Preview[];
      if (tab === 'favorites') {
        const g = await loadReader();
        const previews = await Promise.all(
          g.favorites.map((id) =>
            api.preview(id).catch(async (e) => {
              if (e instanceof ApiError) return null;
              const saved = await metadata.get(`preview:${id}:${language}`);
              return saved ? (JSON.parse(saved) as Preview) : null;
            }),
          ),
        );
        next = previews.filter((x): x is Preview => !!x);
      } else {
        next = [];
        let nextPage: string | undefined;
        do {
          const result = await api.home(
            { cursor: nextPage },
            controller.signal,
          );
          if (gen !== generation.current) return;
          next.push(...result.items);
          nextPage = result.nextCursor ?? undefined;
          if (nextPage && !hasCached && next.length === result.items.length) {
            setItems([...next]);
            setLoading(false);
          }
        } while (nextPage);
      }
      if (gen !== generation.current) return;
      if (tab === 'home') fresh = next;
      freshPublished = true;
      setLoading(false);
      setItems(next);
      const badges = await downloadBadges(next, language);
      if (gen !== generation.current) return;
      setStates(badges);
      await metadata.setMany([
        [cacheKey, JSON.stringify(next)],
        ...next.map((item): [string, string] => [
          `preview:${item.id}:${language}`,
          JSON.stringify(item),
        ]),
      ]);
    } catch (e) {
      if (gen === generation.current) {
        // Keep cached content available when a background refresh fails.
        if (!hasCached && !freshPublished) setError(String(e));
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          freshPublished = true;
          setItems([]);
          setError(String(e));
        }
      }
    } finally {
      if (gen === generation.current) {
        setLoading(false);
        if (!scannedDownloads.current) {
          scannedDownloads.current = true;
          void refreshDownloadedStories(language, fresh).catch(() => {});
        }
      }
    }
  }, [language, tab, guest?.id]);
  useEffect(() => {
    if (!guest) return;
    void load();
    return () => {
      generation.current++;
      catalogRequest.current?.abort();
    };
  }, [load]);

  return { items, setItems, loading, error, setError, load };
}
