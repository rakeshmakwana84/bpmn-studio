# BPMN Studio

**Turn a process sketch and a stakeholder conversation into a clean, valid BPMN 2.0 model.**

BPMN Studio is a web app for business process analysts. You upload an existing process (a `.bpmn` file or just a screenshot), talk through stakeholder requirements with an AI process analyst, and get back an improved BPMN 2.0 diagram that you can edit in the browser and download.

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6) ![React](https://img.shields.io/badge/React-19-61dafb) ![BPMN 2.0](https://img.shields.io/badge/BPMN-2.0-6366f1) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

> **Live demo:** [bpmn-studio-ashen.vercel.app](https://bpmn-studio-ashen.vercel.app/) · **Case study:** [Redesigning card payment disputes](#case-study-card-payment-disputes) · **Contact:** [LinkedIn](https://www.linkedin.com/in/rakesh-makwana-2832809/)

![BPMN Studio home page](docs/screenshots/home.png)

---

## Why I built this

I'm **Rakesh Makwana**, a Product Analyst building BPMN Studio as part of my continuous learning and professional development. Through this project, I'm deepening my BPMN 2.0 modelling expertise, strengthening my process analysis skills, and expanding my understanding of business process management.

In process work, a lot of time goes into the same loop: someone shares a photo of a whiteboard or an old Visio export, the analyst interviews stakeholders, then redraws the process properly. BPMN Studio supports that loop end to end, and building it made me learn the notation in depth, down to every symbol and how it is stored in XML.

## What it does

| Step | What happens |
|---|---|
| **1. Upload** | Drop a `.bpmn` file, or a screenshot of a process from a whiteboard, slide or another tool. |
| **2. Discuss** | The AI analyst restates the process so you can confirm it read it correctly, then asks targeted questions about roles, triggers, decisions, exceptions, hand-offs and SLAs, and suggests improvements. |
| **3. Generate** | One click produces a BPMN 2.0 model with pools, lanes, typed tasks and exception paths, plus a summary of the changes and the assumptions to confirm with stakeholders. |
| **4. Check quality** | A live quality score checks the model against 22 BPMN modelling rules (bpmnlint) as you edit: missing end events, gateways without conditions, disconnected elements and more. Click an issue to jump to the element, or ask the AI to fix it. |
| **5. Sign off** | Export a **requirements summary** (Markdown) from the conversation: objective, scope, stakeholders, MoSCoW-prioritised requirements, as-is vs to-be, KPIs, assumptions and open questions. |
| **6. Refine and export** | Edit the result in a full drag-and-drop BPMN editor, undo the AI's change if you don't like it, and download `.bpmn` (opens in Camunda, Signavio, Bizagi and others) or `.svg` for documents. |

![The studio: editor with quality score, and the AI analyst panel](docs/screenshots/studio.png)

It also includes an **industry process library**: as-is processes for banking (KYC account opening, loan origination), fintech (card chargebacks), insurance (motor claims), retail (returns), finance and HR. Each comes with the pain points an analyst would raise, and an **Improve with AI** button that starts a redesign conversation.

![Industry examples](docs/screenshots/examples.png)

And a **BPMN 2.0 symbol guide**: about 100 symbols across all categories (events, activities, markers, gateways, data, flows, swimlanes, artifacts), each drawn live with a plain-English meaning, a business example and modelling tips.

![BPMN 2.0 symbol guide](docs/screenshots/symbols.png)

## Case study: card payment disputes

The app includes a full as-is → to-be redesign of a card chargeback process (page: `/case-study`). The as-is process relies on manual reviews, a weekly check of the card scheme's portal and a spreadsheet of deadlines. The to-be design:

| Design change | BPMN construct |
|---|---|
| Disputes raised in the app; transaction details fetched automatically | Message start event + service task |
| Eligibility decided by rules | Business rule task + exclusive gateway |
| Provisional credit, chargeback and customer update start together | Parallel gateway |
| Wait for the scheme's decision *or* the deadline, whichever comes first | Event-based gateway + message and timer events |
| Every customer touchpoint made visible | Dedicated communications lane + send tasks |

Both models pass the quality check with no issues. It is an illustrative scenario based on common industry practice; its KPIs are design targets, not measured results.

![Case study page](docs/screenshots/case-study.png)

## Skills this project demonstrates

| Area | Where to look |
|---|---|
| **Business process analysis** | The AI is prompted to work the way an analyst runs a discovery workshop: confirm the as-is process, ask at most three focused questions at a time, and raise common improvements (fewer hand-offs, automation, missing exception paths). See [`api/_lib/prompts.ts`](api/_lib/prompts.ts). |
| **BPMN 2.0 expertise** | Modelling rules (verb-noun task names, labelled gateways, matching split/join, lanes per role) built into generation, and the full symbol guide in [`src/features/symbol-guide/symbols.ts`](src/features/symbol-guide/symbols.ts). |
| **Domain knowledge** | Industry processes with regulatory and operational detail (sanctions/PEP screening, enhanced due diligence, chargeback deadlines, FNOL, fraud scoring, SLA timers), in [`src/lib/bpmn/samples.ts`](src/lib/bpmn/samples.ts). The diagrams are described as data and laid out by a small layout engine I wrote ([`processBuilder.ts`](src/lib/bpmn/processBuilder.ts)). |
| **Quality control** | AI output is never trusted blindly. Every result is read against the BPMN 2.0 metamodel with `bpmn-moddle`, given a layout if it has none, and scored live by bpmnlint with plain-English advice ([`lintConfig.ts`](src/lib/bpmn/lintConfig.ts)). Automated tests check all ~100 symbol previews, and every sample must pass the quality check with zero issues. |
| **Requirements engineering** | A requirements summary generated as structured data: MoSCoW priorities, numbered testable requirements, stakeholders, KPIs and open questions ([`api/requirements.ts`](api/requirements.ts)). |
| **Process redesign** | The [card disputes case study](src/pages/CaseStudyPage.tsx): root causes, design decisions mapped to BPMN constructs, and KPIs. |
| **Product thinking** | Undo for AI changes, clear "assumptions to confirm" for stakeholder follow-up, samples for first-time visitors, and cost controls for a public demo. |
| **Software engineering** | React 19 + TypeScript (strict), Vite, Tailwind CSS, serverless API functions, Vitest. |

## How it works

```mermaid
flowchart LR
  U[Analyst] -->|.bpmn or screenshot| S[React app]
  S -->|chat + diagram + image| C["/api/chat"]
  S -->|"Generate BPMN"| G["/api/generate-bpmn"]
  C -->|streamed reply| S
  C & G --> A[(Claude API)]
  G -->|JSON: summary, changes, assumptions, XML| V{bpmn-moddle check}
  V -->|has layout| E[bpmn-js editor]
  V -->|no layout| L[bpmn-auto-layout] --> E
  E -->|download| F[.bpmn / .svg]
```

**Key design decisions**

- **The API key stays on the server.** The browser talks only to two serverless functions in `api/`, so the key is never exposed.
- **Structured output for generation.** The model returns a JSON object (title, summary, changes, assumptions, XML) that matches a fixed schema, so the UI never has to scrape XML out of free text.
- **Check, then load.** Generated XML goes through `bpmn-moddle` (the BPMN 2.0 metamodel) before it reaches the editor. Missing layout (diagram interchange) is generated with `bpmn-auto-layout`.
- **Password-protected AI.** The editor, examples and symbol guide are open to everyone. The AI features need an access password, checked on the server with a constant-time comparison and a lockout after repeated wrong guesses.
- **Built for a public demo.** Per-visitor hourly rate limits, size limits on uploads and conversations, and screenshots scaled down in the browser before upload.

More detail: [`docs/architecture.md`](docs/architecture.md).

## Tech stack

- **Front end:** React 19, TypeScript, Vite, Tailwind CSS, React Router, lucide icons
- **BPMN:** [bpmn-js](https://bpmn.io/toolkit/bpmn-js/) (modelling and rendering), bpmn-moddle (checking), bpmnlint (quality rules), bpmn-auto-layout
- **AI:** Claude (vision and reasoning) through the official Anthropic TypeScript SDK
- **Hosting:** Vercel (static site + serverless functions)
- **Testing:** Vitest

## Run it locally

You need [Node.js](https://nodejs.org/) 20 or newer and an [Anthropic API key](https://console.anthropic.com/). The editor and the symbol guide work without a key; only the AI chat needs one.

```bash
git clone https://github.com/rakeshmakwana84/bpmn-studio.git
cd bpmn-studio
npm install
cp .env.example .env      # then set ANTHROPIC_API_KEY and CHAT_PASSWORD
npm run dev               # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the app and the API locally |
| `npm test` | Check every symbol preview and sample against the BPMN 2.0 schema and the quality rules |
| `npm run build` | Type-check and build for production |

## Deploy

1. Import the GitHub repo into [Vercel](https://vercel.com/new). It detects Vite automatically.
2. Add the environment variables `ANTHROPIC_API_KEY` and `CHAT_PASSWORD` (and optionally `RATE_LIMIT_PER_HOUR`).
3. In the Anthropic Console, set a **monthly spend limit** for the key. This is the hard cap on demo costs.

## Project structure

```
api/                    Serverless functions (keep the API key off the browser)
  chat.ts               Requirements chat, streamed
  generate-bpmn.ts      Conversation + screenshot/diagram -> BPMN 2.0 XML
  requirements.ts       Conversation -> structured requirements summary
  unlock.ts             Checks the AI access password
  _lib/                 Prompts, validation, password check, rate limiting
public/samples/         Static example files (one with layout, one without)
src/
  pages/                Home, Studio, Examples, Case study, Symbol guide
  features/modeler/     bpmn-js editor wrapper with live linting
  features/quality/     Quality score and issue panel
  features/chat/        Chat panel
  features/upload/      File reading and image downscaling
  features/symbol-guide/ Symbol data and the BPMN XML builders for previews
  lib/bpmn/             Validation, lint rules, auto-layout, industry samples, layout engine
  lib/requirements.ts   Requirements summary -> Markdown
tests/                  Schema and quality checks, requirements export, password tests
docs/                   Architecture notes and screenshots
```

## Roadmap

- [x] Process quality check with live score and plain-English advice
- [x] Requirements summary export for stakeholder sign-off
- [x] As-is → to-be case study
- [ ] Side-by-side as-is vs to-be comparison in the studio
- [ ] PDF export of the requirements summary
- [ ] Interactive symbol quiz for learners

## About me

**Rakesh Makwana**, Product Analyst.
I'm building BPMN Studio as part of my continuous learning and professional development, to deepen my BPMN 2.0 modelling expertise and my understanding of business process management. I'd be glad to talk about this project or process improvement in general: connect with me on [LinkedIn](https://www.linkedin.com/in/rakesh-makwana-2832809/).

## Acknowledgements and license

Diagrams are rendered with [bpmn-js](https://bpmn.io), whose license requires the bpmn.io watermark to stay visible. BPMN is a standard of the [Object Management Group](https://www.omg.org/spec/BPMN/2.0/).

This project is released under the [MIT License](LICENSE).
