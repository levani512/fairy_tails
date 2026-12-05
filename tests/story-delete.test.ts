import { expect, test, vi } from 'vitest';
import { removeStoryFromHomes } from '../apps/cms/src/story-delete';

test('removes only deleted story placements and preserves the deletion transaction', async () => {
  const retained = { id: 'entry-b', story: 5, featured: true, order: 2 };
  const update = vi.fn().mockResolvedValue({});
  const req = {
    transactionID: 'delete-transaction',
    payload: {
      find: vi.fn().mockResolvedValue({
        docs: [
          {
            id: 1,
            entries: [{ story: 4 }, retained],
            include: [4, 5],
            exclude: [],
          },
          { id: 2, entries: [{ story: { id: 4 } }], exclude: [{ id: 4 }, 6] },
        ],
      }),
      update,
    },
  };
  await removeStoryFromHomes({ id: 4, req } as any);
  expect(req.payload.find).toHaveBeenCalledWith(
    expect.objectContaining({ req, pagination: false, depth: 0 }),
  );
  expect(update).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({
      id: 1,
      req,
      data: { entries: [retained], include: [5], exclude: [] },
    }),
  );
  expect(update).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({
      id: 2,
      req,
      data: { entries: [], include: [], exclude: [6] },
    }),
  );
});

test('stops deletion if lobby cleanup fails', async () => {
  const req = {
    payload: {
      find: vi
        .fn()
        .mockResolvedValue({ docs: [{ id: 1, entries: [{ story: 4 }] }] }),
      update: vi.fn().mockRejectedValue(new Error('Database unavailable')),
    },
  };
  await expect(removeStoryFromHomes({ id: 4, req } as any)).rejects.toThrow(
    'Database unavailable',
  );
});
