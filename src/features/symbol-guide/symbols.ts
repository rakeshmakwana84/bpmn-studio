import * as d from './diagram';
import type { Trigger } from './diagram';

export type Level = 'Core' | 'Advanced';

export interface BpmnSymbol {
  id: string;
  name: string;
  category: CategoryId;
  level: Level;
  /** What the symbol means. */
  summary: string;
  /** A concrete business example. */
  example: string;
  /** Common modelling mistake or style advice. */
  tip?: string;
  /** BPMN XML for the live preview. Missing for symbols bpmn-js cannot draw. */
  xml?: string;
}

export type CategoryId =
  | 'start'
  | 'intermediate'
  | 'boundary'
  | 'end'
  | 'activities'
  | 'markers'
  | 'gateways'
  | 'data'
  | 'connections'
  | 'swimlanes'
  | 'artifacts'
  | 'other-diagrams';

export const CATEGORIES: { id: CategoryId; name: string; description: string }[] = [
  { id: 'start', name: 'Start events', description: 'Circles with a thin border. They show what triggers the process.' },
  { id: 'intermediate', name: 'Intermediate events', description: 'Double-bordered circles in the middle of a flow. Catching events (outline icon) wait for something; throwing events (filled icon) send something.' },
  { id: 'boundary', name: 'Boundary events', description: 'Intermediate events attached to the edge of an activity. A solid double border interrupts the activity; a dashed border lets it carry on.' },
  { id: 'end', name: 'End events', description: 'Circles with a thick border. They show how a path finishes and what result it produces.' },
  { id: 'activities', name: 'Activities', description: 'Rounded rectangles: the work that is done. The icon in the corner says how it is done.' },
  { id: 'markers', name: 'Activity markers', description: 'Small symbols at the bottom centre of an activity that say how often or in what way it runs.' },
  { id: 'gateways', name: 'Gateways', description: 'Diamonds that split and join the flow. The symbol inside decides how many paths are taken.' },
  { id: 'data', name: 'Data', description: 'Information and storage the process reads or creates.' },
  { id: 'connections', name: 'Connecting objects', description: 'Lines that link the other symbols. The line style tells you what kind of link it is.' },
  { id: 'swimlanes', name: 'Swimlanes', description: 'Pools and lanes show who is responsible for each part of the process.' },
  { id: 'artifacts', name: 'Artifacts', description: 'Notes and groupings that add explanation without changing how the process runs.' },
  { id: 'other-diagrams', name: 'Choreography & conversation', description: 'Other BPMN 2.0 diagram types that focus on the messages between participants. bpmn-js does not draw these, so they are described only.' },
];

interface TriggerInfo {
  label: string;
  /** "when ..." phrase used to describe catching events. */
  catches: string;
  /** "it ..." phrase used to describe throwing events. */
  throws?: string;
  example: string;
}

const T: Record<Trigger, TriggerInfo> = {
  none: { label: 'None', catches: 'without a specific trigger', throws: 'marks a milestone without sending anything', example: 'An employee decides to submit an expense claim.' },
  message: { label: 'Message', catches: 'when a message arrives from another participant', throws: 'sends a message to another participant', example: 'A customer order arrives by email or API.' },
  timer: { label: 'Timer', catches: 'at a date, after a delay, or on a repeating schedule', example: 'Every Monday at 9:00, or 3 days after the invoice was sent.' },
  conditional: { label: 'Conditional', catches: 'when a business condition becomes true', example: 'Stock level drops below the reorder point.' },
  signal: { label: 'Signal', catches: 'when a broadcast signal is received (anyone may listen)', throws: 'broadcasts a signal to every process listening for it', example: 'A product recall is announced to all open orders.' },
  error: { label: 'Error', catches: 'when an error is thrown inside the activity', throws: 'ends the path with a named error that a boundary event can catch', example: 'Payment is declined by the bank.' },
  escalation: { label: 'Escalation', catches: 'when an escalation is raised', throws: 'raises an escalation to the parent level', example: 'A support ticket passes its SLA and a team lead must step in.' },
  compensation: { label: 'Compensation', catches: 'when compensation (undo) is requested', throws: 'triggers the undo activities of work that already finished', example: 'Cancel a hotel booking after the flight booking failed.' },
  cancel: { label: 'Cancel', catches: 'when the surrounding transaction is cancelled', throws: 'cancels the surrounding transaction', example: 'A travel booking transaction is cancelled by the customer.' },
  link: { label: 'Link', catches: 'as the landing point of a matching link throw event', throws: 'jumps to the matching link catch event, like an off-page connector', example: 'Continue a long process on the next page of the diagram.' },
  terminate: { label: 'Terminate', catches: '', throws: 'stops every active path in the process immediately', example: 'The application is withdrawn, so all parallel checks stop.' },
  multiple: { label: 'Multiple', catches: 'when any one of several triggers happens', throws: 'produces several results at once', example: 'Start when an order arrives by web form or by phone.' },
  parallelMultiple: { label: 'Parallel multiple', catches: 'only when all of several triggers have happened', example: 'Ship only when payment is received and stock is confirmed.' },
};

function eventSymbols(
  category: CategoryId,
  prefix: string,
  triggers: Trigger[],
  build: (t: Trigger) => string,
  describe: (info: TriggerInfo) => string,
  options: { level?: (t: Trigger) => Level; tip?: Partial<Record<Trigger, string>>; nameSuffix?: string } = {},
): BpmnSymbol[] {
  return triggers.map((t) => ({
    id: `${prefix}-${t}`,
    name: `${T[t].label} ${options.nameSuffix ?? ''}`.trim(),
    category,
    level: options.level?.(t) ?? (['none', 'message', 'timer'].includes(t) ? 'Core' : 'Advanced'),
    summary: describe(T[t]),
    example: T[t].example,
    tip: options.tip?.[t],
    xml: build(t),
  }));
}

const START: BpmnSymbol[] = [
  ...eventSymbols(
    'start',
    'start',
    ['none', 'message', 'timer', 'conditional', 'signal', 'multiple', 'parallelMultiple'],
    (t) => d.event('startEvent', t),
    (i) => `Starts a new process instance ${i.catches}.`,
    {
      nameSuffix: 'start event',
      tip: {
        none: 'Name start events with the trigger in past tense, e.g. "Expense claim submitted".',
        message: 'Prefer this over a none start when another party (customer, system) kicks things off.',
      },
    },
  ),
  ...eventSymbols(
    'start',
    'esp-start',
    ['error', 'escalation', 'compensation'],
    (t) => d.eventSubProcessStart(t, true),
    (i) => `Only used inside an event sub-process. Starts the handler ${i.catches}, interrupting the parent process.`,
    { nameSuffix: 'start (event sub-process)', level: () => 'Advanced' },
  ),
  {
    id: 'esp-start-non-interrupting',
    name: 'Non-interrupting start (event sub-process)',
    category: 'start',
    level: 'Advanced',
    summary:
      'A dashed start event inside an event sub-process. It starts the handler while the parent process keeps running. Available for message, timer, conditional, signal, escalation, multiple and parallel multiple triggers.',
    example: 'While an order is being processed, a customer asks for a status update and someone replies.',
    xml: d.eventSubProcessStart('message', false),
  },
];

const INTERMEDIATE: BpmnSymbol[] = [
  ...eventSymbols(
    'intermediate',
    'catch',
    ['message', 'timer', 'conditional', 'signal', 'link', 'multiple', 'parallelMultiple'],
    (t) => d.event('intermediateCatchEvent', t),
    (i) => `Catching: the flow waits here and continues ${i.catches}.`,
    {
      nameSuffix: 'intermediate catch',
      tip: { timer: 'Use it for waiting periods ("Wait 2 days"), not for deadlines on a task. Use a timer boundary event for deadlines.' },
    },
  ),
  ...eventSymbols(
    'intermediate',
    'throw',
    ['none', 'message', 'signal', 'escalation', 'compensation', 'link', 'multiple'],
    (t) => d.event('intermediateThrowEvent', t),
    (i) => `Throwing: when the flow reaches it, it ${i.throws}, then the flow continues.`,
    {
      nameSuffix: 'intermediate throw',
      tip: { none: 'Useful for showing a milestone or state change, such as "Order confirmed".' },
    },
  ),
];

const BOUNDARY: BpmnSymbol[] = [
  ...eventSymbols(
    'boundary',
    'boundary',
    ['message', 'timer', 'conditional', 'signal', 'error', 'escalation', 'compensation', 'cancel', 'multiple', 'parallelMultiple'],
    (t) => d.boundary(t, true),
    (i) =>
      `Interrupting: ${i.catches} while the activity is running, the activity stops and the flow leaves through the boundary path.`,
    {
      nameSuffix: 'boundary (interrupting)',
      level: (t) => (['timer', 'error', 'message'].includes(t) ? 'Core' : 'Advanced'),
      tip: {
        error: 'Every error end event inside a sub-process should have a matching error boundary event outside it.',
        compensation: 'Linked with an association (not a sequence flow) to a compensation activity marked with the rewind marker.',
        cancel: 'Only allowed on a transaction sub-process.',
        timer: 'The classic way to model a deadline or SLA on a task.',
      },
    },
  ),
  ...eventSymbols(
    'boundary',
    'boundary-ni',
    ['message', 'timer', 'conditional', 'signal', 'escalation', 'multiple', 'parallelMultiple'],
    (t) => d.boundary(t, false),
    (i) => `Non-interrupting (dashed): ${i.catches}, a second path starts while the activity carries on.`,
    {
      nameSuffix: 'boundary (non-interrupting)',
      level: (t) => (t === 'timer' ? 'Core' : 'Advanced'),
      tip: { timer: 'Use it for reminders: "After 2 days, send a reminder" while the approval stays open.' },
    },
  ),
];

const END: BpmnSymbol[] = eventSymbols(
  'end',
  'end',
  ['none', 'message', 'error', 'escalation', 'cancel', 'compensation', 'signal', 'terminate', 'multiple'],
  (t) => d.event('endEvent', t),
  (i) => (i === T.none ? 'Ends this path of the process. Other parallel paths keep running.' : `Ends this path and ${i.throws}.`),
  {
    nameSuffix: 'end event',
    level: (t) => (['none', 'message', 'error', 'terminate'].includes(t) ? 'Core' : 'Advanced'),
    tip: {
      none: 'Name end events with the outcome, e.g. "Invoice paid" or "Application rejected".',
      terminate: 'Use sparingly. Usually a proper join is clearer than terminating parallel work.',
      cancel: 'Only allowed inside a transaction sub-process.',
    },
  },
);

const ACTIVITIES: BpmnSymbol[] = [
  { id: 'task', name: 'Task', category: 'activities', level: 'Core', summary: 'A single unit of work that is not broken down further in this diagram.', example: 'Check application.', tip: 'Name tasks verb + noun: "Review contract", not "Contract review".', xml: d.task('task', 'Check application') },
  { id: 'user-task', name: 'User task', category: 'activities', level: 'Core', summary: 'Work done by a person with the help of a software system (a form, a worklist).', example: 'Approve leave request in the HR portal.', xml: d.task('userTask', 'Approve request') },
  { id: 'manual-task', name: 'Manual task', category: 'activities', level: 'Core', summary: 'Work done by a person without any IT system.', example: 'Pack parcel.', xml: d.task('manualTask', 'Pack parcel') },
  { id: 'service-task', name: 'Service task', category: 'activities', level: 'Core', summary: 'Work done automatically by a system or web service.', example: 'Run credit check through the bureau API.', xml: d.task('serviceTask', 'Run credit check') },
  { id: 'send-task', name: 'Send task', category: 'activities', level: 'Advanced', summary: 'Sends a message to another participant. The task is done as soon as the message is sent.', example: 'Send order confirmation.', xml: d.task('sendTask', 'Send confirmation') },
  { id: 'receive-task', name: 'Receive task', category: 'activities', level: 'Advanced', summary: 'Waits for a message from another participant. Similar to a message intermediate catch event.', example: 'Receive signed contract.', xml: d.task('receiveTask', 'Receive contract') },
  { id: 'script-task', name: 'Script task', category: 'activities', level: 'Advanced', summary: 'A script run by the process engine itself.', example: 'Calculate total including tax.', xml: d.task('scriptTask', 'Calculate total') },
  { id: 'business-rule-task', name: 'Business rule task', category: 'activities', level: 'Advanced', summary: 'Applies a business rule or decision table (often DMN) to produce a decision.', example: 'Determine discount level.', tip: 'Keep complex decision logic in a decision table, not in a tree of gateways.', xml: d.task('businessRuleTask', 'Determine discount') },
  { id: 'sub-process-collapsed', name: 'Sub-process (collapsed)', category: 'activities', level: 'Core', summary: 'A group of activities shown as one box. The plus marker means the detail is modelled elsewhere.', example: 'Onboard customer (with its own steps inside).', tip: 'Use sub-processes to keep top-level diagrams to roughly 10-15 elements.', xml: d.collapsedSubProcess('Onboard customer') },
  { id: 'sub-process-expanded', name: 'Sub-process (expanded)', category: 'activities', level: 'Core', summary: 'A sub-process drawn open so its internal flow is visible. It must have its own start and end.', example: 'Handle return: receive item, inspect it, refund.', xml: d.expandedSubProcess('subProcess') },
  { id: 'event-sub-process', name: 'Event sub-process', category: 'activities', level: 'Advanced', summary: 'A dotted sub-process with no incoming or outgoing flows. It starts when its start event fires while the parent runs.', example: 'If the customer cancels at any point, refund and close the order.', xml: d.eventSubProcessStart('message', true) },
  { id: 'transaction', name: 'Transaction', category: 'activities', level: 'Advanced', summary: 'A double-bordered sub-process whose activities must all succeed together or be undone together.', example: 'Book flight, hotel and car as one trip.', xml: d.expandedSubProcess('transaction') },
  { id: 'ad-hoc-sub-process', name: 'Ad-hoc sub-process', category: 'activities', level: 'Advanced', summary: 'A sub-process marked with a tilde. Its activities can be done in any order, any number of times, decided by the performer.', example: 'Investigate a fraud case.', xml: d.adHocSubProcess() },
  { id: 'call-activity', name: 'Call activity', category: 'activities', level: 'Advanced', summary: 'A thick-bordered activity that calls a reusable, separately defined process or task.', example: 'Call the shared "Verify identity" process from several products.', xml: d.task('callActivity', 'Verify identity', '', ' calledElement="VerifyIdentity"') },
];

const MARKERS: BpmnSymbol[] = [
  { id: 'loop', name: 'Standard loop', category: 'markers', level: 'Advanced', summary: 'The circular arrow: the activity repeats while (or until) a condition holds.', example: 'Request missing documents until the file is complete.', xml: d.task('task', 'Request documents', '<bpmn:standardLoopCharacteristics id="L"/>') },
  { id: 'mi-parallel', name: 'Multi-instance (parallel)', category: 'markers', level: 'Advanced', summary: 'Three vertical lines: the activity runs once per item in a list, all at the same time.', example: 'Ask each of 3 suppliers for a quote at once.', xml: d.task('task', 'Request quote', '<bpmn:multiInstanceLoopCharacteristics id="L"/>') },
  { id: 'mi-sequential', name: 'Multi-instance (sequential)', category: 'markers', level: 'Advanced', summary: 'Three horizontal lines: the activity runs once per item in a list, one after another.', example: 'Approve each line item in turn.', xml: d.task('task', 'Approve line item', '<bpmn:multiInstanceLoopCharacteristics id="L" isSequential="true"/>') },
  { id: 'compensation-marker', name: 'Compensation', category: 'markers', level: 'Advanced', summary: 'The rewind marker: an activity that undoes work which already finished. Triggered by compensation events only.', example: 'Refund payment.', xml: d.task('task', 'Refund payment', '', ' isForCompensation="true"') },
];

const GATEWAYS: BpmnSymbol[] = [
  { id: 'exclusive', name: 'Exclusive gateway (XOR)', category: 'gateways', level: 'Core', summary: 'Exactly one outgoing path is taken, based on conditions. When joining, it passes on each arriving flow.', example: '"Amount over 1,000?" Yes → manager approval, No → auto-approve.', tip: 'Label the gateway as a question and every outgoing flow as an answer. A blank diamond means the same thing, but the X is clearer.', xml: d.gateway('exclusiveGateway') },
  { id: 'parallel', name: 'Parallel gateway (AND)', category: 'gateways', level: 'Core', summary: 'Splits into all outgoing paths at once. When joining, it waits until every incoming path has arrived.', example: 'Create IT accounts and prepare laptop at the same time.', tip: 'Always close a parallel split with a parallel join, not an exclusive one.', xml: d.gateway('parallelGateway') },
  { id: 'inclusive', name: 'Inclusive gateway (OR)', category: 'gateways', level: 'Core', summary: 'One or more outgoing paths are taken, depending on which conditions are true. The join waits for all paths that were started.', example: 'Notify by email, SMS, or both, according to customer preferences.', xml: d.gateway('inclusiveGateway') },
  { id: 'event-based', name: 'Event-based gateway', category: 'gateways', level: 'Advanced', summary: 'The path is chosen by whichever event happens first (a message, a timer...). It is followed by catching events or receive tasks.', example: 'Wait for the customer’s reply, or after 7 days close the ticket.', xml: d.gateway('eventBasedGateway') },
  { id: 'event-based-start', name: 'Exclusive event-based gateway (instantiate)', category: 'gateways', level: 'Advanced', summary: 'An event-based gateway that starts the process: the first of several events creates a new instance.', example: 'An order arriving by web or by phone starts the process.', xml: d.gateway('eventBasedGateway', ' instantiate="true" eventGatewayType="Exclusive"') },
  { id: 'parallel-event-based', name: 'Parallel event-based gateway', category: 'gateways', level: 'Advanced', summary: 'Starts a process instance, then waits for all of the following events.', example: 'Start when both the signed contract and the deposit arrive.', xml: d.gateway('eventBasedGateway', ' instantiate="true" eventGatewayType="Parallel"') },
  { id: 'complex', name: 'Complex gateway', category: 'gateways', level: 'Advanced', summary: 'Behaviour that the other gateways cannot express, described by a rule.', example: 'Continue once 3 of 5 reviewers have approved.', tip: 'Add a text annotation that explains the rule, since readers cannot see it otherwise.', xml: d.gateway('complexGateway') },
];

const DATA: BpmnSymbol[] = [
  { id: 'data-object', name: 'Data object', category: 'data', level: 'Core', summary: 'Information created or used during the process, such as a document or record. It exists only while the process runs.', example: 'Purchase order, Invoice [approved].', tip: 'Show the state in square brackets: "Invoice [draft]", "Invoice [approved]".', xml: d.dataObject() },
  { id: 'data-collection', name: 'Data collection', category: 'data', level: 'Advanced', summary: 'A data object with three vertical lines: a list of items.', example: 'Order lines.', xml: d.dataObject(true) },
  { id: 'data-input', name: 'Data input', category: 'data', level: 'Advanced', summary: 'Data object with a white arrow: information the process needs to receive when it starts.', example: 'Loan application.', xml: d.dataIo('input') },
  { id: 'data-output', name: 'Data output', category: 'data', level: 'Advanced', summary: 'Data object with a black arrow: information the process hands back when it ends.', example: 'Credit decision.', xml: d.dataIo('output') },
  { id: 'data-store', name: 'Data store', category: 'data', level: 'Core', summary: 'A place where data is kept beyond the life of the process, such as a database or system.', example: 'CRM, ERP, customer database.', xml: d.dataStore() },
];

const CONNECTIONS: BpmnSymbol[] = [
  { id: 'sequence-flow', name: 'Sequence flow', category: 'connections', level: 'Core', summary: 'Solid line with a filled arrowhead: the order in which activities happen, inside one pool.', example: 'Register invoice → Approve invoice.', tip: 'Sequence flows never cross a pool boundary. Use a message flow between pools.', xml: d.sequenceFlow() },
  { id: 'default-flow', name: 'Default flow', category: 'connections', level: 'Core', summary: 'A sequence flow with a slash near its start: taken when no other condition from the gateway is true.', example: 'Auto-approve unless the amount is over 1,000.', xml: d.defaultFlow() },
  { id: 'conditional-flow', name: 'Conditional flow', category: 'connections', level: 'Advanced', summary: 'A sequence flow from an activity with a small diamond at its start: only followed when its condition is true.', example: 'Apply discount only for VIP customers.', tip: 'Many readers find a gateway clearer than conditional flows.', xml: d.conditionalFlow() },
  { id: 'message-flow', name: 'Message flow', category: 'connections', level: 'Core', summary: 'Dashed line with an open circle and open arrowhead: communication between two separate pools (participants).', example: 'Customer sends a purchase order to the supplier.', xml: d.messageFlow() },
  { id: 'association', name: 'Association', category: 'connections', level: 'Core', summary: 'Dotted line that links artifacts (like text annotations) to other elements.', example: 'Attach a note with an SLA to a task.', xml: d.association() },
  { id: 'data-association', name: 'Data association', category: 'connections', level: 'Core', summary: 'Dotted line with an arrowhead: shows data flowing into or out of an activity.', example: '"Create invoice" produces the Invoice data object.', xml: d.dataAssociation() },
];

const SWIMLANES: BpmnSymbol[] = [
  { id: 'pool', name: 'Pool (participant)', category: 'swimlanes', level: 'Core', summary: 'A large frame for one participant, usually an organisation or a system. Each pool holds its own process.', example: 'Customer service department.', tip: 'Use separate pools for independent parties (customer, supplier) and connect them with message flows.', xml: d.poolWithLanes() },
  { id: 'lane', name: 'Lane', category: 'swimlanes', level: 'Core', summary: 'A sub-division of a pool, usually a role or department. Whoever owns the lane performs the work in it.', example: 'Agent, Team lead.', tip: 'Lanes are an analyst’s best tool for spotting hand-offs: every flow that crosses a lane is a hand-off.', xml: d.poolWithLanes() },
  { id: 'black-box-pool', name: 'Collapsed (black-box) pool', category: 'swimlanes', level: 'Core', summary: 'An empty pool for a participant whose internal process you do not show or do not know.', example: 'The bank, a government agency, the customer.', xml: d.blackBoxPool() },
];

const ARTIFACTS: BpmnSymbol[] = [
  { id: 'text-annotation', name: 'Text annotation', category: 'artifacts', level: 'Core', summary: 'An open bracket with a note for the reader. It has no effect on how the process runs.', example: 'Must be completed within 24 hours.', xml: d.textAnnotation() },
  { id: 'group', name: 'Group', category: 'artifacts', level: 'Advanced', summary: 'A dashed rounded frame that groups elements for documentation or analysis, even across lanes.', example: 'Highlight all steps of "Month-end close".', xml: d.group() },
];

const OTHER: BpmnSymbol[] = [
  { id: 'choreography-task', name: 'Choreography task', category: 'other-diagrams', level: 'Advanced', summary: 'A rounded rectangle with bands at the top and bottom naming the participants. It shows one message exchange between them, without showing their internal processes.', example: 'Buyer → Seller: Request quote.' },
  { id: 'sub-choreography', name: 'Sub-choreography', category: 'other-diagrams', level: 'Advanced', summary: 'A choreography task with a plus marker, grouping several message exchanges.', example: 'Negotiate contract.' },
  { id: 'conversation', name: 'Conversation', category: 'other-diagrams', level: 'Advanced', summary: 'A hexagon in a conversation diagram: a set of related messages between participants, linked to pools by double lines (conversation links).', example: 'Order handling between customer, shop and courier.' },
  { id: 'sub-conversation', name: 'Sub-conversation / call conversation', category: 'other-diagrams', level: 'Advanced', summary: 'A hexagon with a plus marker (sub-conversation) or a thick border (call conversation, reusing a global conversation).', example: 'Payment conversation reused by several processes.' },
];

export const SYMBOLS: BpmnSymbol[] = [
  ...START,
  ...INTERMEDIATE,
  ...BOUNDARY,
  ...END,
  ...ACTIVITIES,
  ...MARKERS,
  ...GATEWAYS,
  ...DATA,
  ...CONNECTIONS,
  ...SWIMLANES,
  ...ARTIFACTS,
  ...OTHER,
];
