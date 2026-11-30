import { CHAT_SYSTEM_PROMPT } from './_lib/prompts.js';
import {
  MODEL,
  PASSWORD_HEADER,
  checkPassword,
  describeApiError,
  errorResponse,
  getClient,
  missingKeyResponse,
  rateLimited,
  readStudioRequest,
  toClaudeMessages,
} from './_lib/server.js';

/**
 * POST /api/chat
 * Streams the assistant's reply back as plain text.
 */
export async function POST(request: Request): Promise<Response> {
  const noKey = missingKeyResponse();
  if (noKey) return noKey;
  const denied = checkPassword(request, request.headers.get(PASSWORD_HEADER));
  if (denied) return denied;
  if (rateLimited(request)) {
    return errorResponse('Hourly demo limit reached. Try again later.', 429);
  }
  const parsed = await readStudioRequest(request);
  if (typeof parsed === 'string') return errorResponse(parsed, 400);

  const stream = getClient().beta.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium' },
    system: CHAT_SYSTEM_PROMPT,
    messages: toClaudeMessages(parsed),
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      stream.on('text', (delta) => controller.enqueue(encoder.encode(delta)));
      try {
        const final = await stream.finalMessage();
        if (final.stop_reason === 'refusal') {
          controller.enqueue(encoder.encode('\n\n_I can’t help with that request. Try rephrasing it._'));
        } else if (final.stop_reason === 'max_tokens') {
          controller.enqueue(encoder.encode('\n\n_(Reply cut off because it was too long.)_'));
        }
      } catch (err) {
        const { message } = describeApiError(err);
        controller.enqueue(encoder.encode(`\n\n⚠️ ${message}`));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
}
