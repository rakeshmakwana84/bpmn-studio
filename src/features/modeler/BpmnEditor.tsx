import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import Modeler from 'bpmn-js/lib/Modeler';
import lintModule from 'bpmn-js-bpmnlint';
import 'bpmn-js-bpmnlint/dist/assets/css/bpmn-js-bpmnlint.css';
import { lintConfig, RULE_ADVICE, type LintResults } from '../../lib/bpmn/lintConfig';

export interface QualityIssue {
  elementId: string;
  /** Element name, or its type ("Exclusive gateway") when it has no name. */
  label: string;
  rule: string;
  severity: 'error' | 'warning';
  message: string;
  advice: string;
}

export interface EditorHandle {
  /** Loads a diagram. Returns import warnings (empty when all is well). */
  importXml(xml: string): Promise<string[]>;
  getXml(): Promise<string>;
  getSvg(): Promise<string>;
  fit(): void;
  /** Selects an element and scrolls it into view. */
  focusElement(id: string): void;
}

interface Viewbox {
  x: number;
  y: number;
  width: number;
  height: number;
  inner: { x: number; y: number; width: number; height: number };
  outer: { width: number; height: number };
}

interface Canvas {
  zoom(level: number | 'fit-viewport', center?: 'auto'): number;
  scrollToElement(element: unknown): void;
  viewbox(): Viewbox;
  viewbox(box: { x: number; y: number; width: number; height: number }): void;
}

/** Fits the diagram, leaving room on the left for the tool palette. */
function fitDiagram(canvas: Canvas) {
  const { inner, outer } = canvas.viewbox();
  if (!inner.width || !inner.height || !outer.width) return;
  const padLeft = 88;
  const pad = 24;
  const availW = outer.width - padLeft - pad;
  const availH = outer.height - pad * 2;
  const scale = Math.min(availW / inner.width, availH / inner.height, 1);
  const width = outer.width / scale;
  const height = outer.height / scale;
  canvas.viewbox({
    x: inner.x - (padLeft + (availW - inner.width * scale) / 2) / scale,
    y: inner.y - (pad + (availH - inner.height * scale) / 2) / scale,
    width,
    height,
  });
}

interface ElementRegistry {
  get(id: string): { type: string; businessObject?: { name?: string } } | undefined;
}

interface Props {
  ref?: Ref<EditorHandle>;
  /** Called whenever the user edits the diagram. */
  onChange?: () => void;
  /** Called with the quality-check results after every import or edit. */
  onQuality?: (issues: QualityIssue[]) => void;
  className?: string;
}

function humanType(type: string): string {
  return type
    .replace(/^bpmn:/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
}

/** Full bpmn-js modeler with live BPMN quality checking (bpmnlint). */
export default function BpmnEditor({ ref, onChange, onQuality, className = '' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const modelerRef = useRef<Modeler | null>(null);
  const callbacks = useRef({ onChange, onQuality });
  callbacks.current = { onChange, onQuality };

  useEffect(() => {
    const modeler = new Modeler({
      container: containerRef.current!,
      keyboard: { bind: false },
      additionalModules: [lintModule],
      linting: { bpmnlint: lintConfig, active: true },
    } as ConstructorParameters<typeof Modeler>[0]);

    modeler.on('commandStack.changed', () => callbacks.current.onChange?.());
    modeler.on('linting.completed', (event: { issues: LintResults }) => {
      const registry = modeler.get<ElementRegistry>('elementRegistry');
      const issues: QualityIssue[] = [];
      for (const [elementId, list] of Object.entries(event.issues)) {
        const element = registry.get(elementId);
        const label = element?.businessObject?.name?.trim() || humanType(element?.type ?? 'element');
        for (const issue of list) {
          const rule = issue.rule.replace(/^bpmnlint\//, '');
          issues.push({
            elementId,
            label,
            rule,
            severity: issue.category === 'warn' ? 'warning' : 'error',
            message: issue.message,
            advice: RULE_ADVICE[rule] ?? issue.message,
          });
        }
      }
      issues.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));
      callbacks.current.onQuality?.(issues);
    });

    modelerRef.current = modeler;
    return () => {
      modeler.destroy();
      modelerRef.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    async importXml(xml) {
      const modeler = modelerRef.current;
      if (!modeler) throw new Error('Editor is not ready yet.');
      const { warnings } = await modeler.importXML(xml);
      fitDiagram(modeler.get<Canvas>('canvas'));
      // bpmn-js types these as strings, but at runtime they are Error objects.
      return warnings.map((w) => (w as unknown as Error).message ?? String(w));
    },
    async getXml() {
      const { xml } = await modelerRef.current!.saveXML({ format: true });
      return xml ?? '';
    },
    async getSvg() {
      const { svg } = await modelerRef.current!.saveSVG();
      return svg;
    },
    fit() {
      if (modelerRef.current) fitDiagram(modelerRef.current.get<Canvas>('canvas'));
    },
    focusElement(id) {
      const modeler = modelerRef.current;
      const element = modeler?.get<ElementRegistry>('elementRegistry').get(id);
      if (!modeler || !element) return;
      modeler.get<{ select(e: unknown): void }>('selection').select(element);
      modeler.get<Canvas>('canvas').scrollToElement(element);
    },
  }));

  return <div ref={containerRef} className={className} />;
}
