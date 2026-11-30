import type { GenerateResponse, RequirementsDoc, StudioRequest } from '../types/api';

const STORAGE_KEY = 'bpmn-studio-access';
const PASSWORD_HEADER = 'x-studio-password';

/** Thrown when the server rejects the stored password (e.g. it was changed). */
export class AccessDeniedError extends Error {}

export function getStoredPassword(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storePassword(password: string | null) {
  try {
    if (password) sessionStorage.setItem(STORAGE_KEY, password);
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage blocked: the password just won't be remembered */
  }
}

export function lockAi() {
  storePassword(null);
}

async function readError(res: Response): Promise<Error> {
  let message = `Request failed (${res.status}).`;
  try {
    const body = (await res.json()) as { error?: string };
    if (body.error) message = body.error;
  } catch {
    /* keep the default message */
  }
  if (res.status === 401) {
    storePassword(null);
    return new AccessDeniedError(message);
  }
  return new Error(message);
}

/** Checks the password with the server and remembers it for this browser tab. */
export async function unlockAi(password: string): Promise<void> {
  const res = await fetch('/api/unlock', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw await readError(res);
  storePassword(password);
}

function headers(): HeadersInit {
  return { 'content-type': 'application/json', [PASSWORD_HEADER]: getStoredPassword() ?? '' };
}

/** Streams the assistant reply, calling onText with each new piece of text. */
export async function streamChat(
  request: StudioRequest,
  onText: (delta: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch('/api/chat', { method: 'POST', headers: headers(), body: JSON.stringify(request), signal });
  if (!res.ok || !res.body) throw await readError(res);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    onText(decoder.decode(value, { stream: true }));
  }
}

export async function generateRequirements(request: StudioRequest, signal?: AbortSignal): Promise<RequirementsDoc> {
  const res = await fetch('/api/requirements', { method: 'POST', headers: headers(), body: JSON.stringify(request), signal });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as RequirementsDoc;
}

export async function generateBpmn(request: StudioRequest, signal?: AbortSignal): Promise<GenerateResponse> {
  const res = await fetch('/api/generate-bpmn', { method: 'POST', headers: headers(), body: JSON.stringify(request), signal });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as GenerateResponse;
}
