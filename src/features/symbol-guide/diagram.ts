/**
 * Tiny BPMN XML builders for the symbol guide. Each returns a complete,
 * valid BPMN 2.0 document that bpmn-js can render as a preview.
 */

const HEAD =
  '<?xml version="1.0" encoding="UTF-8"?>' +
  '<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" ' +
  'xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" ' +
  'xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" ' +
  'xmlns:di="http://www.omg.org/spec/DD/20100524/DI" ' +
  'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
  'id="Defs" targetNamespace="http://bpmn.io/schema/bpmn">';

function doc(semantic: string, di: string, planeRef = 'P'): string {
  return (
    HEAD +
    semantic +
    `<bpmndi:BPMNDiagram id="D"><bpmndi:BPMNPlane id="Plane" bpmnElement="${planeRef}">${di}</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>` +
    '</bpmn:definitions>'
  );
}

function shape(el: string, x: number, y: number, w: number, h: number, attrs = ''): string {
  return `<bpmndi:BPMNShape id="${el}_di" bpmnElement="${el}"${attrs}><dc:Bounds x="${x}" y="${y}" width="${w}" height="${h}"/></bpmndi:BPMNShape>`;
}

function edge(el: string, points: [number, number][]): string {
  const wps = points.map(([x, y]) => `<di:waypoint x="${x}" y="${y}"/>`).join('');
  return `<bpmndi:BPMNEdge id="${el}_di" bpmnElement="${el}">${wps}</bpmndi:BPMNEdge>`;
}

function proc(body: string): string {
  return `<bpmn:process id="P" isExecutable="false">${body}</bpmn:process>`;
}

export type Trigger =
  | 'none'
  | 'message'
  | 'timer'
  | 'conditional'
  | 'signal'
  | 'error'
  | 'escalation'
  | 'compensation'
  | 'cancel'
  | 'link'
  | 'terminate'
  | 'multiple'
  | 'parallelMultiple';

const DEFINITION: Record<Exclude<Trigger, 'none' | 'multiple' | 'parallelMultiple'>, string> = {
  message: 'messageEventDefinition',
  timer: 'timerEventDefinition',
  conditional: 'conditionalEventDefinition',
  signal: 'signalEventDefinition',
  error: 'errorEventDefinition',
  escalation: 'escalationEventDefinition',
  compensation: 'compensateEventDefinition',
  cancel: 'cancelEventDefinition',
  link: 'linkEventDefinition',
  terminate: 'terminateEventDefinition',
};

function definitions(trigger: Trigger): { inner: string; attrs: string } {
  if (trigger === 'none') return { inner: '', attrs: '' };
  if (trigger === 'multiple' || trigger === 'parallelMultiple') {
    return {
      inner: '<bpmn:messageEventDefinition id="ED_1"/><bpmn:signalEventDefinition id="ED_2"/>',
      attrs: trigger === 'parallelMultiple' ? ' parallelMultiple="true"' : '',
    };
  }
  return { inner: `<bpmn:${DEFINITION[trigger]} id="ED_1"/>`, attrs: '' };
}

export type EventTag = 'startEvent' | 'endEvent' | 'intermediateCatchEvent' | 'intermediateThrowEvent';

export function event(tag: EventTag, trigger: Trigger): string {
  const { inner, attrs } = definitions(trigger);
  return doc(proc(`<bpmn:${tag} id="E"${attrs}>${inner}</bpmn:${tag}>`), shape('E', 0, 0, 36, 36));
}

/** A task with a boundary event attached to its lower edge. */
export function boundary(trigger: Trigger, interrupting = true): string {
  const { inner, attrs } = definitions(trigger);
  const cancel = interrupting ? '' : ' cancelActivity="false"';
  return doc(
    proc(
      '<bpmn:task id="T" name="Activity"/>' +
        `<bpmn:boundaryEvent id="B" attachedToRef="T"${cancel}${attrs}>${inner}</bpmn:boundaryEvent>`,
    ),
    shape('T', 0, 0, 100, 80) + shape('B', 32, 62, 36, 36),
  );
}

/** A start event inside an event sub-process (the only place some start types are allowed). */
export function eventSubProcessStart(trigger: Trigger, interrupting = true): string {
  const { inner, attrs } = definitions(trigger);
  const int = interrupting ? '' : ' isInterrupting="false"';
  return doc(
    proc(
      '<bpmn:subProcess id="S" triggeredByEvent="true">' +
        `<bpmn:startEvent id="E"${int}${attrs}>${inner}</bpmn:startEvent>` +
        '<bpmn:task id="T" name="Handle"/>' +
        '<bpmn:sequenceFlow id="F" sourceRef="E" targetRef="T"/>' +
        '</bpmn:subProcess>',
    ),
    shape('S', 0, 0, 240, 130, ' isExpanded="true"') +
      shape('E', 30, 47, 36, 36) +
      shape('T', 110, 25, 100, 80) +
      edge('F', [[66, 65], [110, 65]]),
  );
}

export function task(tag: string, name: string, inner = '', attrs = ''): string {
  return doc(proc(`<bpmn:${tag} id="T" name="${name}"${attrs}>${inner}</bpmn:${tag}>`), shape('T', 0, 0, 100, 80));
}

export function collapsedSubProcess(name = 'Sub-process', attrs = '', inner = ''): string {
  return doc(
    proc(`<bpmn:subProcess id="T" name="${name}"${attrs}>${inner}</bpmn:subProcess>`),
    shape('T', 0, 0, 100, 80, ' isExpanded="false"'),
  );
}

export function expandedSubProcess(tag: 'subProcess' | 'transaction', attrs = ''): string {
  return doc(
    proc(
      `<bpmn:${tag} id="S"${attrs}>` +
        '<bpmn:startEvent id="S1"/><bpmn:task id="T1" name="Do work"/><bpmn:endEvent id="E1"/>' +
        '<bpmn:sequenceFlow id="F1" sourceRef="S1" targetRef="T1"/><bpmn:sequenceFlow id="F2" sourceRef="T1" targetRef="E1"/>' +
        `</bpmn:${tag}>`,
    ),
    shape('S', 0, 0, 330, 150, ' isExpanded="true"') +
      shape('S1', 30, 57, 36, 36) +
      shape('T1', 110, 35, 100, 80) +
      shape('E1', 260, 57, 36, 36) +
      edge('F1', [[66, 75], [110, 75]]) +
      edge('F2', [[210, 75], [260, 75]]),
  );
}

export function adHocSubProcess(): string {
  return doc(
    proc('<bpmn:adHocSubProcess id="S"><bpmn:task id="T1" name="Check stock"/><bpmn:task id="T2" name="Call customer"/></bpmn:adHocSubProcess>'),
    shape('S', 0, 0, 290, 150, ' isExpanded="true"') + shape('T1', 30, 30, 100, 80) + shape('T2', 160, 30, 100, 80),
  );
}

export function gateway(tag: string, attrs = '', markerVisible = true): string {
  return doc(
    proc(`<bpmn:${tag} id="G"${attrs}/>`),
    shape('G', 0, 0, 50, 50, markerVisible ? ' isMarkerVisible="true"' : ''),
  );
}

export function sequenceFlow(): string {
  return doc(
    proc(
      '<bpmn:task id="T1" name="Step A"/><bpmn:task id="T2" name="Step B"/>' +
        '<bpmn:sequenceFlow id="F" sourceRef="T1" targetRef="T2"/>',
    ),
    shape('T1', 0, 0, 100, 80) + shape('T2', 180, 0, 100, 80) + edge('F', [[100, 40], [180, 40]]),
  );
}

export function defaultFlow(): string {
  return doc(
    proc(
      '<bpmn:exclusiveGateway id="G" name="Amount?" default="F1"/>' +
        '<bpmn:task id="T1" name="Auto-approve"/><bpmn:task id="T2" name="Manager review"/>' +
        '<bpmn:sequenceFlow id="F1" sourceRef="G" targetRef="T1"/>' +
        '<bpmn:sequenceFlow id="F2" name="&gt; 1,000" sourceRef="G" targetRef="T2">' +
        '<bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">amount &gt; 1000</bpmn:conditionExpression>' +
        '</bpmn:sequenceFlow>',
    ),
    shape('G', 0, 55, 50, 50, ' isMarkerVisible="true"') +
      shape('T1', 130, 0, 100, 80) +
      shape('T2', 130, 120, 100, 80) +
      edge('F1', [[25, 55], [25, 40], [130, 40]]) +
      edge('F2', [[25, 105], [25, 160], [130, 160]]),
  );
}

export function conditionalFlow(): string {
  return doc(
    proc(
      '<bpmn:task id="T1" name="Check order"/><bpmn:task id="T2" name="Apply discount"/>' +
        '<bpmn:sequenceFlow id="F" name="VIP customer" sourceRef="T1" targetRef="T2">' +
        '<bpmn:conditionExpression xsi:type="bpmn:tFormalExpression">isVip</bpmn:conditionExpression>' +
        '</bpmn:sequenceFlow>',
    ),
    shape('T1', 0, 0, 100, 80) + shape('T2', 200, 0, 100, 80) + edge('F', [[100, 40], [200, 40]]),
  );
}

export function messageFlow(): string {
  return doc(
    '<bpmn:collaboration id="C">' +
      '<bpmn:participant id="PA" name="Customer"/><bpmn:participant id="PB" name="Supplier"/>' +
      '<bpmn:messageFlow id="M" name="Purchase order" sourceRef="PA" targetRef="PB"/>' +
      '</bpmn:collaboration>',
    shape('PA', 0, 0, 400, 60, ' isHorizontal="true"') +
      shape('PB', 0, 160, 400, 60, ' isHorizontal="true"') +
      edge('M', [[200, 60], [200, 160]]),
    'C',
  );
}

export function association(): string {
  return doc(
    proc(
      '<bpmn:task id="T" name="Verify identity"/>' +
        '<bpmn:textAnnotation id="A"><bpmn:text>Must be done within 24 hours</bpmn:text></bpmn:textAnnotation>' +
        '<bpmn:association id="AS" sourceRef="T" targetRef="A"/>',
    ),
    shape('T', 0, 60, 100, 80) + shape('A', 160, 0, 130, 50) + edge('AS', [[100, 80], [160, 25]]),
  );
}

export function dataAssociation(): string {
  return doc(
    proc(
      '<bpmn:dataObject id="DO"/><bpmn:dataObjectReference id="DOR" name="Invoice" dataObjectRef="DO"/>' +
        '<bpmn:task id="T" name="Create invoice"><bpmn:dataOutputAssociation id="DA"><bpmn:targetRef>DOR</bpmn:targetRef></bpmn:dataOutputAssociation></bpmn:task>',
    ),
    shape('T', 0, 0, 100, 80) + shape('DOR', 172, 100, 36, 50) + edge('DA', [[100, 60], [172, 115]]),
  );
}

export function dataObject(collection = false): string {
  return doc(
    proc(
      `<bpmn:dataObject id="DO"${collection ? ' isCollection="true"' : ''}/>` +
        `<bpmn:dataObjectReference id="DOR" dataObjectRef="DO"/>`,
    ),
    shape('DOR', 0, 0, 36, 50),
  );
}

export function dataIo(kind: 'input' | 'output'): string {
  const io =
    kind === 'input'
      ? '<bpmn:dataInput id="IO"/><bpmn:inputSet id="IS"><bpmn:dataInputRefs>IO</bpmn:dataInputRefs></bpmn:inputSet><bpmn:outputSet id="OS"/>'
      : '<bpmn:dataOutput id="IO"/><bpmn:inputSet id="IS"/><bpmn:outputSet id="OS"><bpmn:dataOutputRefs>IO</bpmn:dataOutputRefs></bpmn:outputSet>';
  return doc(proc(`<bpmn:ioSpecification id="IOS">${io}</bpmn:ioSpecification>`), shape('IO', 0, 0, 36, 50));
}

export function dataStore(): string {
  return doc(proc('<bpmn:dataStoreReference id="DS" name="CRM"/>'), shape('DS', 0, 0, 50, 50));
}

export function poolWithLanes(): string {
  return doc(
    '<bpmn:collaboration id="C"><bpmn:participant id="Pool" name="Customer service" processRef="P"/></bpmn:collaboration>' +
      proc(
        '<bpmn:laneSet id="LS">' +
          '<bpmn:lane id="L1" name="Agent"><bpmn:flowNodeRef>T1</bpmn:flowNodeRef></bpmn:lane>' +
          '<bpmn:lane id="L2" name="Team lead"><bpmn:flowNodeRef>T2</bpmn:flowNodeRef></bpmn:lane>' +
          '</bpmn:laneSet>' +
          '<bpmn:task id="T1" name="Log complaint"/><bpmn:task id="T2" name="Approve refund"/>' +
          '<bpmn:sequenceFlow id="F" sourceRef="T1" targetRef="T2"/>',
      ),
    shape('Pool', 0, 0, 460, 250, ' isHorizontal="true"') +
      shape('L1', 30, 0, 430, 125, ' isHorizontal="true"') +
      shape('L2', 30, 125, 430, 125, ' isHorizontal="true"') +
      shape('T1', 90, 22, 100, 80) +
      shape('T2', 290, 147, 100, 80) +
      edge('F', [[190, 62], [240, 62], [240, 187], [290, 187]]),
    'C',
  );
}

export function blackBoxPool(): string {
  return doc(
    '<bpmn:collaboration id="C"><bpmn:participant id="Pool" name="Bank (external)"/></bpmn:collaboration>',
    shape('Pool', 0, 0, 400, 60, ' isHorizontal="true"'),
    'C',
  );
}

export function group(): string {
  return doc(
    '<bpmn:category id="Cat"><bpmn:categoryValue id="CV" value="Month-end close"/></bpmn:category>' +
      proc(
        '<bpmn:task id="T1" name="Reconcile accounts"/><bpmn:task id="T2" name="Post accruals"/>' +
          '<bpmn:sequenceFlow id="F" sourceRef="T1" targetRef="T2"/>' +
          '<bpmn:group id="G" categoryValueRef="CV"/>',
      ),
    shape('G', -25, -35, 330, 140) +
      shape('T1', 0, 0, 100, 80) +
      shape('T2', 180, 0, 100, 80) +
      edge('F', [[100, 40], [180, 40]]),
  );
}

export function textAnnotation(): string {
  return doc(
    proc('<bpmn:textAnnotation id="A"><bpmn:text>Ask the customer for a reference number</bpmn:text></bpmn:textAnnotation>'),
    shape('A', 0, 0, 160, 60),
  );
}
