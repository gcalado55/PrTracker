// delete-account: permanently deletes the caller's account and all their data.
//
// The App Store requires in-app account deletion. Users can't delete
// auth.users rows through the API, so this function does it with the server
// key. Deleting the auth user cascades to every table (see docs/database.md).
//
// No dependencies: two calls to the Supabase Auth API with fetch.
//   1. GET  /auth/v1/user              (with the caller's token) -> who is asking
//   2. DELETE /auth/v1/admin/users/:id (with the server key)     -> delete them
//
// verify_jwt is off in config.jsonc: the gateway check doesn't support the new
// signing keys, and step 1 verifies the caller with the Auth server instead.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

/** The server (secret) key. New projects expose SUPABASE_SECRET_KEYS; older ones SUPABASE_SERVICE_ROLE_KEY. */
function serverKey(): string | undefined {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    try {
      const parsed = JSON.parse(keys) as Record<string, string>;
      const key = parsed.default ?? Object.values(parsed)[0];
      if (key) return key;
    } catch {
      // fall through to the legacy key
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
}

/** Headers that authenticate as the server. Legacy keys are JWTs and also go in Authorization. */
function serverHeaders(key: string): HeadersInit {
  return key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const key = serverKey();
  if (!url || !key) return json({ error: 'server_misconfigured' }, 500);

  const auth = req.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return json({ error: 'not_signed_in' }, 401);

  // 1. Who is calling? The Auth server checks the token (signature, expiry, user still exists).
  const who = await fetch(`${url}/auth/v1/user`, { headers: { ...serverHeaders(key), Authorization: auth } });
  if (!who.ok) return json({ error: 'not_signed_in' }, 401);
  const user = (await who.json()) as { id?: string };
  if (!user.id) return json({ error: 'not_signed_in' }, 401);

  // 2. Delete them. The database cascades to profiles, plans, workouts, sets, weights, links.
  const deleted = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: 'DELETE',
    headers: serverHeaders(key),
  });
  if (!deleted.ok) {
    console.error('delete-account: admin delete failed', deleted.status, await deleted.text());
    return json({ error: 'delete_failed' }, 502);
  }

  console.log('delete-account: deleted user', user.id);
  return json({ deleted: true });
});
