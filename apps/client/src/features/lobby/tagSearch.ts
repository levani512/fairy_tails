import type { Language, Tag } from '../../../../../packages/shared/src/index';

export const tagLabel = (tag: Tag, language: Language) =>
  tag.labels[language] ?? tag.labels.en ?? tag.id;

const searchable = (text: string) =>
  text.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function matchingTags(tags: Tag[], language: Language, query: string) {
  const search = searchable(query);
  return tags.filter(
    (tag) => tag.active && searchable(tagLabel(tag, language)).includes(search),
  );
}
export function toggleTag(selected: string[], id: string) {
  return selected.includes(id)
    ? selected.filter((value) => value !== id)
    : [...selected, id];
}
