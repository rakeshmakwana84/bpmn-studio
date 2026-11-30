import { BpmnModdle } from 'bpmn-moddle';
import { layoutProcess } from 'bpmn-auto-layout';

export interface PreparedBpmn {
  xml: string;
  /** Problems found while reading the XML (unknown attributes, broken references, ...). */
  warnings: string[];
  /** True when diagram layout was missing and generated automatically. */
  autoLaidOut: boolean;
}

/** Element types that need a shape or edge in the diagram. */
const DRAWABLE = /^bpmn:(.*(Event|Task|Gateway|SubProcess)|Transaction|CallActivity|SequenceFlow|DataObjectReference|DataStoreReference)$/;

interface ModdleElement {
  $type: string;
  id?: string;
  flowElements?: ModdleElement[];
  rootElements?: ModdleElement[];
  diagrams?: { plane?: { planeElement?: { bpmnElement?: { id?: string } }[] } }[];
}

/** Removes Markdown code fences and anything before the XML starts. */
export function cleanXml(raw: string): string {
  let xml = raw.trim().replace(/^```(?:xml|bpmn)?\s*/i, '').replace(/```\s*$/, '');
  const start = xml.search(/<\?xml|<(\w+:)?definitions/);
  if (start > 0) xml = xml.slice(start);
  return xml.trim();
}

function collectDrawableIds(el: ModdleElement, out: Set<string>) {
  for (const child of el.flowElements ?? []) {
    if (child.id && DRAWABLE.test(child.$type)) out.add(child.id);
    collectDrawableIds(child, out);
  }
}

/**
 * Checks that XML is readable BPMN 2.0 and makes sure it can be drawn.
 * Throws an Error with a readable message if the XML cannot be used at all.
 */
export async function prepareBpmn(raw: string): Promise<PreparedBpmn> {
  const xml = cleanXml(raw);
  const moddle = BpmnModdle();

  let definitions: ModdleElement;
  let parseWarnings: { message: string }[];
  try {
    const result = await moddle.fromXML(xml, 'bpmn:Definitions');
    definitions = result.rootElement as unknown as ModdleElement;
    parseWarnings = result.warnings;
  } catch (err) {
    throw new Error(`This is not valid BPMN 2.0 XML: ${(err as Error).message}`);
  }

  const warnings = parseWarnings.map((w) => w.message);
  const roots = definitions.rootElements ?? [];
  const processes = roots.filter((r) => r.$type === 'bpmn:Process');
  if (processes.length === 0 && !roots.some((r) => r.$type === 'bpmn:Collaboration')) {
    throw new Error('The file contains no process to show.');
  }

  const needed = new Set<string>();
  processes.forEach((p) => collectDrawableIds(p, needed));
  const drawn = new Set(
    (definitions.diagrams ?? []).flatMap((d) =>
      (d.plane?.planeElement ?? []).map((pe) => pe.bpmnElement?.id).filter(Boolean),
    ),
  );
  const missing = [...needed].filter((id) => !drawn.has(id));

  if (drawn.size === 0 || missing.length > needed.size / 2) {
    // Layout is missing or mostly missing: generate it. (Pools/lanes are not
    // supported by the auto-layouter, so it only runs when it is really needed.)
    try {
      return { xml: await layoutProcess(xml), warnings, autoLaidOut: true };
    } catch (err) {
      throw new Error(`The diagram has no layout and auto-layout failed: ${(err as Error).message}`);
    }
  }
  if (missing.length > 0) {
    warnings.push(`${missing.length} element(s) have no position in the diagram and will not be shown: ${missing.slice(0, 5).join(', ')}`);
  }
  return { xml, warnings, autoLaidOut: false };
}
