/** Request/response contract shared by the React app and the /api functions. */

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export type ImageMediaType = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

export interface ProcessImage {
  mediaType: ImageMediaType;
  /** Base64 data, without the `data:...;base64,` prefix. */
  data: string;
}

export interface StudioRequest {
  messages: ChatMessage[];
  /** The diagram currently open in the editor, if any. */
  bpmnXml?: string;
  /** A screenshot or photo of an existing process, if one was uploaded. */
  image?: ProcessImage;
}

export interface GenerateResponse {
  title: string;
  summary: string;
  changes: string[];
  assumptions: string[];
  bpmnXml: string;
}

export type RequirementType = 'Functional' | 'Non-functional' | 'Business rule' | 'Compliance';
export type Priority = 'Must' | 'Should' | 'Could';

/** Structured requirements summary, built from the chat for stakeholder sign-off. */
export interface RequirementsDoc {
  title: string;
  objective: string;
  inScope: string[];
  outOfScope: string[];
  stakeholders: { role: string; interest: string }[];
  requirements: { id: string; type: RequirementType; description: string; priority: Priority; rationale: string }[];
  asIsToBe: { area: string; asIs: string; toBe: string }[];
  kpis: { name: string; target: string }[];
  assumptions: string[];
  openQuestions: string[];
}

export interface ApiError {
  error: string;
}
