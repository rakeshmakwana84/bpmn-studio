# Architecture

## Overview

BPMN Studio is a single-page React app with four serverless API functions.

| Part | Responsibility |
|---|---|
| `src/pages/StudioPage.tsx` | Holds the studio state: current diagram, uploaded screenshot, chat history, last AI result (for undo), quality issues. |
| `src/features/modeler/BpmnEditor.tsx` | React wrapper around the bpmn-js `Modeler` with the bpmn-js-bpmnlint module, exposing `importXml`, `getXml`, `getSvg`, `fit` and `focusElement`, and reporting lint results after every edit. |
| `src/lib/bpmn/lintConfig.ts` | The bpmnlint rule set (bundled statically, so no build plugin is needed) and plain-English advice per rule. |
| `src/features/quality/QualityPanel.tsx` | Quality score (100, minus 10 per error and 3 per warning) and the clickable issue list. |
| `api/requirements.ts` | Turns the conversation into a structured requirements summary; `src/lib/requirements.ts` renders it as Markdown. |
| `api/unlock.ts` | Checks the AI access password. Every AI endpoint also checks it, via the `x-studio-password` header. |
| `src/lib/bpmn/prepare.ts` | Every diagram (uploaded or AI-generated) passes through here: strips Markdown fences, reads the XML against the BPMN 2.0 metamodel, and adds layout when it is missing. |
| `api/chat.ts` | Requirements-discovery chat. Streams plain text back to the browser. |
| `api/generate-bpmn.ts` | Produces the model as JSON matching a fixed schema: `{ title, summary, changes[], assumptions[], bpmnXml }`. |
| `api/_lib/server.ts` | Request validation, size limits, best-effort rate limiting, error mapping. |

## Request flow

1. The browser sends the chat history, the current diagram XML (read from the editor at send time) and the screenshot, if any.
2. The server attaches the screenshot and diagram to the **first** user turn. That keeps the start of the request the same on every turn, so prompt caching can reuse it and repeat turns cost less.
3. For generation, the server adds a final "generate now" instruction and asks for structured JSON output.
4. The browser checks the XML, auto-layouts it if needed, and loads it into the editor. The previous diagram is kept so the user can undo.

## Model settings

- Model: Claude Opus 5.5 (`claude-opus-5-5`), which reads screenshots well and models processes well.
- Chat runs at `medium` effort (responsive); generation runs at `high` effort (quality matters more than speed).
- Server-side refusal fallbacks are enabled (`fallbacks: "default"`), so a false-positive safety decline is retried on a fallback model instead of failing.

## Local development

`vite.config.ts` includes a small plugin that runs the `api/*.ts` handlers inside the Vite dev server, so `npm run dev` gives you the full app without the Vercel CLI. On Vercel, each file in `api/` becomes a serverless function, and files in `api/_lib` (the underscore prefix) are shared code, not endpoints.

## Cost and abuse controls

- Max 40 messages per conversation, 8,000 characters per message, 400 KB of diagram XML, about 5 MB per image.
- Images are scaled down to at most 2000 px in the browser before upload.
- Per-IP hourly limit (`RATE_LIMIT_PER_HOUR`, default 20). Serverless instances don't share memory, so this is best-effort; the hard cap is the monthly spend limit on the API key.

## Symbol guide

`src/features/symbol-guide/diagram.ts` builds a small, complete BPMN document for each symbol (an event alone, a task with a boundary event, a pool with lanes, and so on), and `BpmnPreview` renders it with the bpmn-js `Viewer` once the card scrolls into view. `tests/bpmn.test.ts` checks every preview against the BPMN 2.0 schema.
