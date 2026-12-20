import type { Payload } from 'payload';
import { childSchema, type Child } from '../../../packages/shared/src/family';
import { mergeChild } from '../../../packages/shared/src/merge-child';

// The existing JSON column holds the revision. Compare the complete previous
// value atomically, including pre-revision rows. A concurrent write forces a
// fresh read/merge instead of overwriting another device.
export async function saveProfile(
  payload: Payload,
  parentId: number,
  child: Child,
  base?: Child,
) {
  const ownerKey = parentId + ':' + child.id;
  const pool = payload.db.pool;
  for (let retry = 0; retry < 5; retry++) {
    const { rows } = await pool.query(
      'SELECT profile FROM child_profiles WHERE owner_key=$1 AND parent_id=$2',
      [ownerKey, parentId],
    );
    const previous = rows[0]?.profile;
    const remote = previous ? childSchema.parse(previous) : undefined;
    const revision = remote?.revision ?? 0;
    const next =
      remote && (!base || (base.revision ?? 0) !== revision)
        ? mergeChild(base, child, remote)
        : { ...child };
    next.revision = revision + 1;
    const result = await pool.query(
      `INSERT INTO child_profiles (owner_key,parent_id,profile) VALUES ($1,$2,$3::jsonb)
       ON CONFLICT (owner_key) DO UPDATE SET profile=EXCLUDED.profile, updated_at=now()
       WHERE child_profiles.parent_id=EXCLUDED.parent_id AND child_profiles.profile=$4::jsonb
       RETURNING id`,
      [
        ownerKey,
        parentId,
        JSON.stringify(next),
        previous ? JSON.stringify(previous) : null,
      ],
    );
    if (result.rowCount === 1) return next;
  }
  throw new Error('Concurrent profile edits. Please sync again.');
}
