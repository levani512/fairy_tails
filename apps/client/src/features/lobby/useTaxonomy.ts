import { useEffect, useState } from 'react';
import type {
  Tag,
  Category,
  Character,
} from '../../../../../packages/shared/src/index';
import { api } from '../../api';
import { metadata } from '../../storage';

export function useTaxonomy() {
  const [tags, setTags] = useState<Tag[]>([]),
    [categories, setCategories] = useState<Category[]>([]),
    [characters, setCharacters] = useState<Character[]>([]);
  useEffect(() => {
    let active = true;
    async function loadFilters() {
      try {
        const cached = await metadata.get('lobby-taxonomy');
        if (active && cached) {
          const data = JSON.parse(cached);
          setTags(data.tags ?? []);
          setCategories(data.categories ?? []);
          setCharacters(data.characters ?? []);
        }
      } catch {
        /* A damaged cache must not block fresh data. */
      }
      const results = await Promise.allSettled([
        api.tags(),
        api.get<Category[]>('/categories'),
        api.get<Character[]>('/characters'),
      ]);
      if (!active) return;
      const [tagsResult, categoriesResult, charactersResult] = results;
      if (tagsResult.status === 'fulfilled') setTags(tagsResult.value);
      if (categoriesResult.status === 'fulfilled')
        setCategories(categoriesResult.value);
      if (charactersResult.status === 'fulfilled')
        setCharacters(charactersResult.value);
      if (
        tagsResult.status === 'fulfilled' &&
        categoriesResult.status === 'fulfilled' &&
        charactersResult.status === 'fulfilled'
      ) {
        await metadata
          .set(
            'lobby-taxonomy',
            JSON.stringify({
              tags: tagsResult.value,
              categories: categoriesResult.value,
              characters: charactersResult.value,
            }),
          )
          .catch(() => {});
      }
    }
    void loadFilters();
    return () => {
      active = false;
    };
  }, []);

  return { tags, categories, characters };
}
