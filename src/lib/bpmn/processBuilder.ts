/**
 * Builds a complete BPMN 2.0 document (semantics + diagram layout) from a
 * compact description: lanes, nodes placed on a column grid, and flows.
 * Used for the industry example library, so each example is plain data.
 */

export type NodeType =
  | 'startEvent'
  | 'endEvent'
  | 'intermediateCatchEvent'
  | 'intermediateThrowEvent'
  | 'boundaryEvent'
  | 'task'
  | 'userTask'
  | 'serviceTask'
  | 'sendTask'
  | 'receiveTask'
  | 'manualTask'
  | 'businessRuleTask'
  | 'subProcess'
  | 'exclusiveGateway'
  | 'parallelGateway'
  | 'inclusiveGateway'
  | 'eventBasedGateway';

export type EventKind = 'message' | 'timer' | 'error' | 'signal' | 'conditional' | 'escalation' | 'terminate';

export interface NodeSpec {
  id: string;
  type: NodeType;
  name?: string;
  lane: string;
  col: number;
  /** Row within the lane (0 = top). */
  row?: number;
  event?: EventKind;
  /** For boundary events: the activity they are attached to. */
  attachedTo?: string;
  /** For boundary events: false draws a dashed, non-interrupting event. */
  interrupting?: boolean;
}

export interface FlowSpec {
  from: string;
  to: string;
  name?: string;
  /** Marks the default flow of a gateway. */
  isDefault?: boolean;
}

export interface MessageSpec {
  /** A node id or an external pool id. */
  from: string;
  to: string;
  name?: string;
}

export interface ProcessSpec {
  id: string;
  name: string;
  participant: string;
  lanes: { id: string; name: string }[];
  nodes: NodeSpec[];
  flows: FlowSpec[];
  /** Black-box pools for external parties (customer, card scheme...), drawn above. */
  externals?: { id: string; name: string }[];
  messages?: MessageSpec[];
}

const COL_W = 150;
const ROW_H = 120;
const LANE_PAD = 20;
const POOL_X = 120;
const LANE_X = POOL_X + 30;
const FIRST_COL = LANE_X + 80;
const EXT_H = 60;
const EXT_GAP = 80;

const SIZE: Record<string, [number, number]> = { event: [36, 36], gateway: [50, 50], activity: [100, 80] };

function kind(type: NodeType): 'event' | 'gateway' | 'activity' {
  if (type.endsWith('Event')) return 'event';
  if (type.endsWith('Gateway')) return 'gateway';
  return 'activity';
}

const EVENT_DEF: Record<EventKind, string> = {
  message: 'messageEventDefinition',
  timer: 'timerEventDefinition',
  error: 'errorEventDefinition',
  signal: 'signalEventDefinition',
  conditional: 'conditionalEventDefinition',
  escalation: 'escalationEventDefinition',
  terminate: 'terminateEventDefinition',
};

interface Box {
  cx: number;
  cy: number;
  w: number;
  h: number;
  kind: 'event' | 'gateway' | 'activity';
}

type Pt = [number, number];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildProcessXml(spec: ProcessSpec): string {
  const externals = spec.externals ?? [];
  const poolTop = 80 + externals.length * (EXT_H + EXT_GAP);

  // Lane geometry
  const rowsPerLane = new Map<string, number>();
  for (const n of spec.nodes) {
    if (n.type === 'boundaryEvent') continue;
    rowsPerLane.set(n.lane, Math.max(rowsPerLane.get(n.lane) ?? 1, (n.row ?? 0) + 1));
  }
  const laneTop = new Map<string, number>();
  const laneHeight = new Map<string, number>();
  let y = poolTop;
  for (const lane of spec.lanes) {
    const h = (rowsPerLane.get(lane.id) ?? 1) * ROW_H + LANE_PAD;
    laneTop.set(lane.id, y);
    laneHeight.set(lane.id, h);
    y += h;
  }
  const poolHeight = y - poolTop;
  const maxCol = Math.max(...spec.nodes.map((n) => n.col));
  const poolWidth = FIRST_COL + maxCol * COL_W + 110 - POOL_X;

  // Node boxes
  const box = new Map<string, Box>();
  for (const n of spec.nodes.filter((n) => n.type !== 'boundaryEvent')) {
    const k = kind(n.type);
    const [w, h] = SIZE[k];
    box.set(n.id, {
      cx: FIRST_COL + n.col * COL_W,
      cy: laneTop.get(n.lane)! + ROW_H / 2 + LANE_PAD / 2 + (n.row ?? 0) * ROW_H,
      w,
      h,
      kind: k,
    });
  }
  for (const n of spec.nodes.filter((n) => n.type === 'boundaryEvent')) {
    const host = box.get(n.attachedTo!)!;
    box.set(n.id, { cx: host.cx + 25, cy: host.cy + host.h / 2, w: 36, h: 36, kind: 'event' });
  }

  const extTop = (i: number) => 80 + i * (EXT_H + EXT_GAP);

  // Semantics
  const flows = spec.flows.map((f, i) => ({ ...f, id: `Flow_${i + 1}` }));
  const incoming = (id: string) => flows.filter((f) => f.to === id).map((f) => `<bpmn:incoming>${f.id}</bpmn:incoming>`).join('');
  const outgoing = (id: string) => flows.filter((f) => f.from === id).map((f) => `<bpmn:outgoing>${f.id}</bpmn:outgoing>`).join('');

  const nodesXml = spec.nodes
    .map((n) => {
      const attrs: string[] = [`id="${n.id}"`];
      if (n.name) attrs.push(`name="${esc(n.name)}"`);
      if (n.type === 'boundaryEvent') {
        attrs.push(`attachedToRef="${n.attachedTo}"`);
        if (n.interrupting === false) attrs.push('cancelActivity="false"');
      }
      if (n.type.endsWith('Gateway')) {
        const def = flows.find((f) => f.from === n.id && f.isDefault);
        if (def) attrs.push(`default="${def.id}"`);
      }
      const def = n.event ? `<bpmn:${EVENT_DEF[n.event]} id="${n.id}_def"/>` : '';
      return `<bpmn:${n.type} ${attrs.join(' ')}>${incoming(n.id)}${outgoing(n.id)}${def}</bpmn:${n.type}>`;
    })
    .join('');

  const typeOf = new Map(spec.nodes.map((n) => [n.id, n.type]));
  const flowsXml = flows
    .map((f) => {
      const open = `<bpmn:sequenceFlow id="${f.id}"${f.name ? ` name="${esc(f.name)}"` : ''} sourceRef="${f.from}" targetRef="${f.to}"`;
      // Named, non-default branches of a decision carry their condition.
      const decision = ['exclusiveGateway', 'inclusiveGateway'].includes(typeOf.get(f.from) ?? '');
      if (decision && f.name && !f.isDefault) {
        return `${open}><bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">${esc(f.name)}</bpmn:conditionExpression></bpmn:sequenceFlow>`;
      }
      return `${open}/>`;
    })
    .join('');

  const lanesXml = spec.lanes
    .map(
      (l) =>
        `<bpmn:lane id="${l.id}" name="${esc(l.name)}">` +
        spec.nodes
          .filter((n) => n.lane === l.id || (n.type === 'boundaryEvent' && spec.nodes.find((h) => h.id === n.attachedTo)?.lane === l.id))
          .map((n) => `<bpmn:flowNodeRef>${n.id}</bpmn:flowNodeRef>`)
          .join('') +
        '</bpmn:lane>',
    )
    .join('');

  const messages = (spec.messages ?? []).map((m, i) => ({ ...m, id: `Message_${i + 1}` }));
  const collaborationXml =
    '<bpmn:collaboration id="Collaboration_1">' +
    `<bpmn:participant id="Participant_Main" name="${esc(spec.participant)}" processRef="${spec.id}"/>` +
    externals.map((e) => `<bpmn:participant id="${e.id}" name="${esc(e.name)}"/>`).join('') +
    messages
      .map((m) => `<bpmn:messageFlow id="${m.id}"${m.name ? ` name="${esc(m.name)}"` : ''} sourceRef="${m.from}" targetRef="${m.to}"/>`)
      .join('') +
    '</bpmn:collaboration>';

  const processXml =
    `<bpmn:process id="${spec.id}" name="${esc(spec.name)}" isExecutable="false">` +
    `<bpmn:laneSet id="LaneSet_1">${lanesXml}</bpmn:laneSet>${nodesXml}${flowsXml}</bpmn:process>`;

  // Diagram
  const shape = (id: string, x: number, yy: number, w: number, h: number, extra = '') =>
    `<bpmndi:BPMNShape id="${id}_di" bpmnElement="${id}"${extra}><dc:Bounds x="${Math.round(x)}" y="${Math.round(yy)}" width="${w}" height="${h}"/></bpmndi:BPMNShape>`;
  const edge = (id: string, pts: Pt[]) =>
    `<bpmndi:BPMNEdge id="${id}_di" bpmnElement="${id}">${pts.map(([px, py]) => `<di:waypoint x="${Math.round(px)}" y="${Math.round(py)}"/>`).join('')}</bpmndi:BPMNEdge>`;

  let di = shape('Participant_Main', POOL_X, poolTop, poolWidth, poolHeight, ' isHorizontal="true"');
  externals.forEach((e, i) => (di += shape(e.id, POOL_X, extTop(i), poolWidth, EXT_H, ' isHorizontal="true"')));
  for (const l of spec.lanes) di += shape(l.id, LANE_X, laneTop.get(l.id)!, poolWidth - 30, laneHeight.get(l.id)!, ' isHorizontal="true"');
  for (const n of spec.nodes) {
    const b = box.get(n.id)!;
    di += shape(n.id, b.cx - b.w / 2, b.cy - b.h / 2, b.w, b.h, n.type === 'exclusiveGateway' ? ' isMarkerVisible="true"' : '');
  }

  const isBoundary = new Set(spec.nodes.filter((n) => n.type === 'boundaryEvent').map((n) => n.id));
  for (const f of flows) di += edge(f.id, route(box.get(f.from)!, box.get(f.to)!, isBoundary.has(f.from)));

  for (const m of messages) {
    const extIndex = (id: string) => externals.findIndex((e) => e.id === id);
    const fromExt = extIndex(m.from);
    if (fromExt >= 0) {
      const t = box.get(m.to)!;
      const x = t.cx - 12;
      di += edge(m.id, [[x, extTop(fromExt) + EXT_H], [x, t.cy - t.h / 2 + (t.kind === 'event' ? 4 : 0)]]);
    } else {
      const s = box.get(m.from)!;
      const x = s.cx + 12;
      di += edge(m.id, [[x, s.cy - s.h / 2 + (s.kind === 'event' ? 4 : 0)], [x, extTop(extIndex(m.to)) + EXT_H]]);
    }
  }

  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" ' +
    'xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
    `id="Definitions_${spec.id}" targetNamespace="http://bpmn.io/schema/bpmn">` +
    collaborationXml +
    processXml +
    `<bpmndi:BPMNDiagram id="BPMNDiagram_1"><bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Collaboration_1">${di}</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>` +
    '</bpmn:definitions>'
  );
}

/** Orthogonal routing between two boxes on the grid. */
function route(a: Box, b: Box, fromBoundary: boolean): Pt[] {
  const right = (x: Box): Pt => [x.cx + x.w / 2, x.cy];
  const left = (x: Box): Pt => [x.cx - x.w / 2, x.cy];
  const top = (x: Box): Pt => [x.cx, x.cy - x.h / 2];
  const bottom = (x: Box): Pt => [x.cx, x.cy + x.h / 2];
  const below = b.cy > a.cy;

  if (fromBoundary) {
    if (Math.abs(b.cx - a.cx) < 60) return [bottom(a), top(b)];
    return [bottom(a), [a.cx, b.cy], left(b)];
  }
  if (b.cx <= a.cx) {
    // Loop back: go underneath both shapes (message flows arrive from above).
    // Events carry their label underneath, so pass below the label.
    const yy = Math.max(a.cy + a.h / 2 + (a.kind === 'event' ? 34 : 16), b.cy + b.h / 2 + 16);
    return [bottom(a), [a.cx, yy], [b.cx, yy], bottom(b)];
  }
  if (Math.abs(a.cy - b.cy) < 1) return [right(a), left(b)];
  if (a.kind === 'gateway') return [below ? bottom(a) : top(a), [a.cx, b.cy], left(b)];
  if (b.kind === 'gateway') return [right(a), [b.cx, a.cy], below ? top(b) : bottom(b)];
  const midX = (a.cx + a.w / 2 + b.cx - b.w / 2) / 2;
  return [right(a), [midX, a.cy], [midX, b.cy], left(b)];
}
