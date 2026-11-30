import type { RequirementsDoc } from '../src/types/api';
import { REQUIREMENTS_SYSTEM_PROMPT } from './_lib/prompts.js';
import {
  MODEL,
  PASSWORD_HEADER,
  checkPassword,
  describeApiError,
  errorResponse,
  getClient,
  json,
  missingKeyResponse,
  rateLimited,
  readStudioRequest,
  toClaudeMessages,
} from './_lib/server.js';

const str = { type: 'string' } as const;
const strList = { type: 'array', items: str } as const;
const obj = (properties: Record<string, unknown>) =>
  ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties }) as const;

const SCHEMA = obj({
  title: str,
  objective: str,
  inScope: strList,
  outOfScope: strList,
  stakeholders: { type: 'array', items: obj({ role: str, interest: str }) },
  requirements: {
    type: 'array',
    items: obj({
      id: str,
      type: { type: 'string', enum: ['Functional', 'Non-functional', 'Business rule', 'Compliance'] },
      description: str,
      priority: { type: 'string', enum: ['Must', 'Should', 'Could'] },
      rationale: str,
    }),
  },
  asIsToBe: { type: 'array', items: obj({ area: str, asIs: str, toBe: str }) },
  kpis: { type: 'array', items: obj({ name: str, target: str }) },
  assumptions: strList,
  openQuestions: strList,
});

/**
 * POST /api/requirements
 * Turns the requirements conversation into a structured summary document.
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

  const messages = toClaudeMessages(parsed);
  messages.push({ role: 'user', content: 'Write the requirements summary now, based on everything above.' });

  try {
    const final = await getClient()
      .beta.messages.stream({
        model: MODEL,
        max_tokens: 32000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
        system: REQUIREMENTS_SYSTEM_PROMPT,
        messages,
      })
      .finalMessage();

    if (final.stop_reason === 'refusal') {
      return errorResponse('The AI declined this request. Try rephrasing the conversation.', 422);
    }
    if (final.stop_reason === 'max_tokens') {
      return errorResponse('The summary was too long to finish. Try a shorter conversation.', 422);
    }
    const text = final.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    try {
      return json(JSON.parse(text) as RequirementsDoc);
    } catch {
      return errorResponse('The AI returned an unreadable result. Please try again.', 502);
    }
  } catch (err) {
    const { message, status } = describeApiError(err);
    return errorResponse(message, status);
  }
}
