import { checkPassword, errorResponse, json } from './_lib/server.js';

/**
 * POST /api/unlock  { "password": "..." }
 * Lets the browser check the AI access password before storing it.
 */
export async function POST(request: Request): Promise<Response> {
  let password: unknown;
  try {
    password = ((await request.json()) as { password?: unknown }).password;
  } catch {
    return errorResponse('Request body must be JSON.', 400);
  }
  const denied = checkPassword(request, typeof password === 'string' ? password.slice(0, 200) : null);
  return denied ?? json({ ok: true });
}
