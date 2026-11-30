import type { GenerateResponse } from '../src/types/api';
import { GENERATE_SYSTEM_PROMPT } from './_lib/prompts.js';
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

const RESULT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'summary', 'changes', 'assumptions', 'bpmnXml'],
  properties: {
    title: { type: 'string', description: 'Short process name, e.g. "Invoice approval"' },
    summary: { type: 'string', description: '2-3 sentence summary of the model' },
    changes: { type: 'array', items: { type: 'string' } },
    assumptions: { type: 'array', items: { type: 'string' } },
    bpmnXml: { type: 'string', description: 'Complete BPMN 2.0 XML including BPMNDiagram' },
  },
} as const;

/**
 * POST /api/generate-bpmn
 * Turns the conversation (plus screenshot / current diagram) into BPMN 2.0 XML.
 * The browser checks the XML with bpmn-moddle and auto-layouts it if needed.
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
  // The chat history ends with the assistant's last reply; ask for the model explicitly.
  messages.push({
    role: 'user',
    content: 'Generate the BPMN 2.0 model now, based on everything above.',
  });

  try {
    const final = await getClient()
      .beta.messages.stream({
        model: MODEL,
        max_tokens: 64000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: {
          effort: 'high',
          format: { type: 'json_schema', schema: RESULT_SCHEMA },
        },
        system: GENERATE_SYSTEM_PROMPT,
        messages,
      })
      .finalMessage();

    if (final.stop_reason === 'refusal') {
      return errorResponse('The AI declined this request. Try rephrasing the requirements.', 422);
    }
    if (final.stop_reason === 'max_tokens') {
      return errorResponse('The process is too large to generate in one go. Try splitting it.', 422);
    }
    const text = final.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    let result: GenerateResponse;
    try {
      result = JSON.parse(text) as GenerateResponse;
    } catch {
      return errorResponse('The AI returned an unreadable result. Please try again.', 502);
    }
    return json(result);
  } catch (err) {
    const { message, status } = describeApiError(err);
    return errorResponse(message, status);
  }
}
