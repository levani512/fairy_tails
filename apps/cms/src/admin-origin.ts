// Hosting proxies may expose an internal HTTP URL to Next.js. Match the
// browser against our configured public server URL, not forwarded headers.
export function validAdminOrigin(
  origin: string | null,
  requestURL: string | undefined,
  serverURL: string | undefined,
) {
  if (!origin || origin === 'null') return false;
  try {
    const expected = new URL(serverURL || requestURL || '').origin;
    return origin === expected;
  } catch {
    return false;
  }
}
