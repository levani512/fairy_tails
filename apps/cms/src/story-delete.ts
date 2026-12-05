import type { CollectionBeforeDeleteHook } from 'payload';

const relationID = (value: any) => String(value?.id ?? value);

// Remove lobby placements in the same transaction before deleting their story.
// homes.entries.story is required, so Postgres cannot SET NULL on deletion.
export const removeStoryFromHomes: CollectionBeforeDeleteHook = async ({
  id,
  req,
}) => {
  const homes = await req.payload.find({
    collection: 'homes',
    where: {
      or: [
        { 'entries.story': { equals: id } },
        { include: { equals: id } },
        { exclude: { equals: id } },
      ],
    },
    pagination: false,
    depth: 0,
    req,
    overrideAccess: true,
  });
  for (const home of homes.docs) {
    await req.payload.update({
      collection: 'homes',
      id: home.id,
      data: {
        entries: (home.entries ?? []).filter(
          (entry) => relationID(entry.story) !== String(id),
        ),
        include: (home.include ?? []).filter(
          (story) => relationID(story) !== String(id),
        ),
        exclude: (home.exclude ?? []).filter(
          (story) => relationID(story) !== String(id),
        ),
      },
      req,
      overrideAccess: true,
    });
  }
};
