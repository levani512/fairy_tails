import {
  type Story,
  type HomeVariant,
} from '../../../../packages/shared/src/index';
import type { Story as PayloadStory, Home } from '../payload-types';

function relationId(value: number | { id: number }) {
  return String(typeof value === 'object' ? (value.id ?? value) : value);
}

export function storySummary(doc: PayloadStory): Story {
  return {
    id: String(doc.id),
    slug: doc.slug,
    status: doc.status,
    updatedAt: doc.updatedAt ?? new Date().toISOString(),
    minAge: doc.minAge!,
    maxAge: doc.maxAge!,
    tags: (doc.tags ?? []).map(relationId),
    categories: (doc.categories ?? []).map(relationId),
    characters: (doc.characters ?? []).map(relationId),
    access: doc.access,
    translations: {},
  };
}

export function toHome(d: Home): HomeVariant {
  return {
    id: String(d.id),
    name: d.name,
    active: d.active!,
    countries: d.countries ?? [],
    channels: d.channels ?? [],
    fallback: !!d.fallback,
    priority: d.priority ?? 0,
    include: (d.include ?? []).map(relationId),
    exclude: (d.exclude ?? []).map(relationId),
    entries: (d.entries ?? []).map((e) => ({
      storyId: relationId(e.story),
      access: e.access || undefined,
      featured: !!e.featured,
      order: e.order ?? 0,
    })),
  };
}
