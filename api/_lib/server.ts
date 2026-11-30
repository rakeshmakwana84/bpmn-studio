import Anthropic from '@anthropic-ai/sdk';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { StudioRequest } from '../../src/types/api';

/** Header the browser uses to send the access password. */
export const PASSWORD_HEADER = 'x-studio-password';

export const MODEL = 'claude-opus-5-5';

/** Limits that keep a public demo cheap and safe. */
const MAX_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 8_000;
const MAX_XML_CHARS = 400_000;
const MAX_IMAGE_BASE64_CHARS = 7_000_000; // ~5 MB image
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

let client: Anthropic | undefined;
export function getClient(): Anthropic {
  client ??= new Anthropic();
  return client;
}

/** Returns an error response when the server has no API key configured. */
export function missingKeyResponse(): Response | null {
  if (process.env.ANTHROPIC_API_KEY) return null;
  return errorResponse(
    'The AI is not configured: set ANTHROPIC_API_KEY (copy .env.example to .env locally, or add it in Vercel project settings).',
    503,
  );
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export function errorResponse(message: string, status: number): Response {
  return json({ error: message }, status);
}

function clientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

/** Constant-time comparison, so response timing doesn't leak the password. */
function passwordMatches(candidate: string, expected: string): boolean {
  const a = createHash('sha256').update(candidate).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

const failedAttempts = new Map<string, number[]>();
const MAX_FAILED_PER_HOUR = 10;

/**
 * Checks the AI access password. Returns an error response, or null when the
 * password is right. Repeated wrong guesses from one IP are locked out for an hour.
 */
export function checkPassword(request: Request, candidate: string | null): Response | null {
  const expected = process.env.CHAT_PASSWORD;
  if (!expected) {
    return errorResponse('AI access is not configured: set CHAT_PASSWORD on the server.', 503);
  }
  const ip = clientIp(request);
  const now = Date.now();
  const recent = (failedAttempts.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= MAX_FAILED_PER_HOUR) {
    return errorResponse('Too many wrong passwords. Try again in an hour.', 429);
  }
  if (candidate && passwordMatches(candidate, expected)) return null;
  recent.push(now);
  failedAttempts.set(ip, recent);
  return errorResponse('Wrong password.', 401);
}

/**
 * Best-effort per-IP limiter. Serverless instances don't share memory, so this
 * slows abuse rather than guaranteeing a hard cap. The real cap is the monthly
 * spend limit set in the Anthropic Console.
 */
const hits = new Map<string, number[]>();
export function rateLimited(request: Request): boolean {
  const limit = Number(process.env.RATE_LIMIT_PER_HOUR ?? 20);
  const ip = clientIp(request);
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= limit) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

/** Parses and validates the request body. Returns an error message on failure. */
export async function readStudioRequest(request: Request): Promise<StudioRequest | string> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return 'Request body must be JSON.';
  }
  const b = body as Partial<StudioRequest>;
  if (!Array.isArray(b.messages) || b.messages.length === 0) return 'messages is required.';
  if (b.messages.length > MAX_MESSAGES) return 'The conversation is too long. Start a new chat.';
  for (const m of b.messages) {
    if ((m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') {
      return 'Each message needs a role and text content.';
    }
    if (m.content.length > MAX_MESSAGE_CHARS) return 'One of the messages is too long.';
  }
  if (b.messages[0].role !== 'user') return 'The conversation must start with a user message.';
  if (b.bpmnXml !== undefined && (typeof b.bpmnXml !== 'string' || b.bpmnXml.length > MAX_XML_CHARS)) {
    return 'The diagram is too large.';
  }
  if (b.image !== undefined) {
    if (!IMAGE_TYPES.has(b.image.mediaType) || typeof b.image.data !== 'string') {
      return 'Images must be PNG, JPEG, WebP or GIF.';
    }
    if (b.image.data.length > MAX_IMAGE_BASE64_CHARS) return 'The image is larger than 5 MB.';
  }
  return { messages: b.messages, bpmnXml: b.bpmnXml, image: b.image };
}

/**
 * Converts the app's chat history into Claude messages. The uploaded image and
 * the current diagram are attached to the first user turn so the prefix stays
 * stable across turns (good for prompt caching).
 */
export function toClaudeMessages(req: StudioRequest): Anthropic.Beta.BetaMessageParam[] {
  return req.messages.map((m, i) => {
    if (i !== 0) return { role: m.role, content: m.content };
    const content: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (req.image) {
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: req.image.mediaType, data: req.image.data },
      });
      content.push({ type: 'text', text: 'Above: a screenshot of the existing process.' });
    }
    if (req.bpmnXml) {
      content.push({
        type: 'text',
        text: `The diagram currently open in the editor (BPMN 2.0 XML):\n<current_bpmn>\n${req.bpmnXml}\n</current_bpmn>`,
      });
    }
    content.push({ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } });
    return { role: 'user', content };
  });
}

export function describeApiError(err: unknown): { message: string; status: number } {
  console.error('[api]', err);
  if (err instanceof Anthropic.AuthenticationError) {
    return { message: 'The server API key is missing or invalid.', status: 500 };
  }
  if (err instanceof Anthropic.RateLimitError) {
    return { message: 'The AI service is busy. Try again in a minute.', status: 429 };
  }
  if (err instanceof Anthropic.BadRequestError) {
    return { message: `The AI service rejected the request: ${err.message}`, status: 400 };
  }
  if (err instanceof Anthropic.APIError) {
    return { message: 'The AI service had a problem. Try again shortly.', status: 502 };
  }
  return { message: 'Unexpected server error.', status: 500 };
}
