import { randomUUID } from 'node:crypto';
import type { Payload } from 'payload';

export type RenewClaim = () => Promise<boolean>;

// Use database time for expiry. Only the current lease holder may renew or
// release a claim, even if an old worker wakes up after another has taken over.
export async function withClaim<T>(
  payload: Payload,
  name: string,
  run: (renew: RenewClaim) => Promise<T>,
  ttlSeconds = 300,
): Promise<T | undefined> {
  const key = 'fairytails:lease:' + name;
  const token = randomUUID();
  const pool = payload.db.pool;
  const acquired = await pool.query(
    `INSERT INTO payload_kv (key,data)
    VALUES ($1,jsonb_build_object('token',$2::text,'until',now()+$3::int*interval '1 second'))
    ON CONFLICT (key) DO UPDATE SET data=EXCLUDED.data
    WHERE (payload_kv.data->>'until')::timestamptz<=now()
    RETURNING id`,
    [key, token, ttlSeconds],
  );
  if (!acquired.rowCount) return;
  const renew = async () => {
    const result = await pool.query(
      `UPDATE payload_kv SET data=jsonb_set(data,'{until}',to_jsonb(now()+$3::int*interval '1 second'))
     WHERE key=$1 AND data->>'token'=$2 AND (data->>'until')::timestamptz>now()`,
      [key, token, ttlSeconds],
    );
    return result.rowCount === 1;
  };
  try {
    return await run(renew);
  } finally {
    await pool.query(
      "DELETE FROM payload_kv WHERE key=$1 AND data->>'token'=$2",
      [key, token],
    );
  }
}
