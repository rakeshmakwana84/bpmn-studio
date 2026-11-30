import { readFileSync } from 'node:fs';
import { BpmnModdle } from 'bpmn-moddle';
import { describe, expect, it } from 'vitest';
import { SYMBOLS } from '../src/features/symbol-guide/symbols';
import { cleanXml, prepareBpmn } from '../src/lib/bpmn/prepare';
import { EMPTY_DIAGRAM } from '../src/lib/bpmn/templates';
import { SAMPLES } from '../src/lib/bpmn/samples';
import { buildProcessXml } from '../src/lib/bpmn/processBuilder';
import { checkPassword } from '../api/_lib/server';
import { Linter } from 'bpmnlint';
import { lintConfig } from '../src/lib/bpmn/lintConfig';
import { requirementsToMarkdown } from '../src/lib/requirements';

const moddle = BpmnModdle();

describe('symbol guide', () => {
  it('has unique ids', () => {
    const ids = SYMBOLS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const symbol of SYMBOLS.filter((s) => s.xml)) {
    it(`${symbol.name} preview is valid BPMN 2.0`, async () => {
      const { warnings } = await moddle.fromXML(symbol.xml!);
      expect(warnings.map((w) => w.message)).toEqual([]);
    });
  }
});

describe('industry samples', () => {
  for (const sample of SAMPLES.filter((s) => s.spec)) {
    it(`${sample.name} is valid BPMN 2.0 with complete layout`, async () => {
      const xml = buildProcessXml(sample.spec!);
      const { warnings } = await moddle.fromXML(xml);
      expect(warnings.map((w) => w.message)).toEqual([]);
      const prepared = await prepareBpmn(xml);
      expect(prepared.autoLaidOut).toBe(false);
      expect(prepared.warnings).toEqual([]);
    });
  }

  for (const sample of SAMPLES) {
    it(`${sample.name} has no quality-check errors`, async () => {
      const xml = sample.spec ? buildProcessXml(sample.spec) : readFileSync(`public${sample.url}`, 'utf8');
      const { rootElement } = await moddle.fromXML(xml);
      const results = await new Linter(lintConfig).lint(rootElement);
      const problems = Object.values(results)
        .flat()
        .map((r) => `${r.category} ${(r as { rule?: string }).rule ?? ''} ${r.id}: ${r.message}`);
      expect(problems).toEqual([]);
    });
  }

  it('every flow references existing nodes', () => {
    for (const s of SAMPLES.filter((x) => x.spec)) {
      const ids = new Set(s.spec!.nodes.map((n) => n.id));
      for (const f of s.spec!.flows) {
        expect(ids.has(f.from), `${s.id}: ${f.from}`).toBe(true);
        expect(ids.has(f.to), `${s.id}: ${f.to}`).toBe(true);
      }
    }
  });
});

describe('requirements export', () => {
  it('renders every section as Markdown', () => {
    const md = requirementsToMarkdown(
      {
        title: 'Card disputes',
        objective: 'Credit customers on time.',
        inScope: ['Card disputes'],
        outOfScope: [],
        stakeholders: [{ role: 'Disputes team', interest: 'Fewer manual steps' }],
        requirements: [{ id: 'REQ-01', type: 'Compliance', description: 'Credit within 10 days | always', priority: 'Must', rationale: 'Regulation' }],
        asIsToBe: [{ area: 'Credit', asIs: 'Manual', toBe: 'Automatic' }],
        kpis: [{ name: 'On-time credit', target: '100%' }],
        assumptions: ['Scheme API available'],
        openQuestions: [],
      },
      'Test Author',
      new Date('2026-01-02'),
    );
    expect(md).toContain('# Card disputes: requirements summary');
    expect(md).toContain('| REQ-01 | Compliance | Must | Credit within 10 days \\| always | Regulation |');
    expect(md).toContain('2026-01-02');
    expect(md).toContain('_None._');
  });
});

describe('AI access password', () => {
  const req = (ip: string) => new Request('http://x/api/chat', { headers: { 'x-forwarded-for': ip } });

  it('accepts the right password and rejects a wrong one', () => {
    process.env.CHAT_PASSWORD = 'secret';
    expect(checkPassword(req('1.1.1.1'), 'secret')).toBeNull();
    expect(checkPassword(req('1.1.1.1'), 'wrong')?.status).toBe(401);
    expect(checkPassword(req('1.1.1.1'), null)?.status).toBe(401);
  });

  it('locks out an IP after 10 wrong guesses', () => {
    process.env.CHAT_PASSWORD = 'secret';
    for (let i = 0; i < 10; i++) checkPassword(req('2.2.2.2'), 'guess');
    expect(checkPassword(req('2.2.2.2'), 'secret')?.status).toBe(429);
  });

  it('fails closed when no password is configured', () => {
    delete process.env.CHAT_PASSWORD;
    expect(checkPassword(req('3.3.3.3'), 'anything')?.status).toBe(503);
  });
});

describe('prepareBpmn', () => {
  it('accepts the bundled sample with layout as-is', async () => {
    const xml = readFileSync('public/samples/invoice-approval.bpmn', 'utf8');
    const result = await prepareBpmn(xml);
    expect(result.warnings).toEqual([]);
    expect(result.autoLaidOut).toBe(false);
  });

  it('adds layout to a process without diagram information', async () => {
    const xml = readFileSync('public/samples/employee-onboarding.bpmn', 'utf8');
    const result = await prepareBpmn(xml);
    expect(result.autoLaidOut).toBe(true);
    expect(result.xml).toContain('bpmndi:BPMNShape');
  });

  it('accepts the empty template', async () => {
    await expect(prepareBpmn(EMPTY_DIAGRAM)).resolves.toMatchObject({ autoLaidOut: false });
  });

  it('strips Markdown code fences from AI output', () => {
    expect(cleanXml('```xml\n<bpmn:definitions/>\n```')).toBe('<bpmn:definitions/>');
  });

  it('rejects text that is not BPMN', async () => {
    await expect(prepareBpmn('hello world')).rejects.toThrow(/not valid BPMN/);
  });
});
