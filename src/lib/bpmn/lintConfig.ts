/**
 * bpmnlint configuration for the studio's quality checker. bpmnlint usually
 * needs a bundler plugin to pack its rules; here they are imported directly and
 * served through bpmnlint's static resolver.
 */
import StaticResolver from 'bpmnlint/lib/resolver/static-resolver';
import adHocSubProcess from 'bpmnlint/rules/ad-hoc-sub-process';
import conditionalFlows from 'bpmnlint/rules/conditional-flows';
import endEventRequired from 'bpmnlint/rules/end-event-required';
import eventBasedGateway from 'bpmnlint/rules/event-based-gateway';
import eventSubProcessTypedStartEvent from 'bpmnlint/rules/event-sub-process-typed-start-event';
import fakeJoin from 'bpmnlint/rules/fake-join';
import labelRequired from 'bpmnlint/rules/label-required';
import linkEvent from 'bpmnlint/rules/link-event';
import noComplexGateway from 'bpmnlint/rules/no-complex-gateway';
import noDisconnected from 'bpmnlint/rules/no-disconnected';
import noDuplicateSequenceFlows from 'bpmnlint/rules/no-duplicate-sequence-flows';
import noGatewayJoinFork from 'bpmnlint/rules/no-gateway-join-fork';
import noImplicitSplit from 'bpmnlint/rules/no-implicit-split';
import noImplicitEnd from 'bpmnlint/rules/no-implicit-end';
import noImplicitStart from 'bpmnlint/rules/no-implicit-start';
import noOverlappingElements from 'bpmnlint/rules/no-overlapping-elements';
import singleBlankStartEvent from 'bpmnlint/rules/single-blank-start-event';
import singleEventDefinition from 'bpmnlint/rules/single-event-definition';
import startEventRequired from 'bpmnlint/rules/start-event-required';
import subProcessBlankStartEvent from 'bpmnlint/rules/sub-process-blank-start-event';
import superfluousGateway from 'bpmnlint/rules/superfluous-gateway';
import superfluousTermination from 'bpmnlint/rules/superfluous-termination';

type Level = 'error' | 'warn';

const RULES: Record<string, [Level, unknown]> = {
  'ad-hoc-sub-process': ['error', adHocSubProcess],
  'conditional-flows': ['error', conditionalFlows],
  'end-event-required': ['error', endEventRequired],
  'event-based-gateway': ['error', eventBasedGateway],
  'event-sub-process-typed-start-event': ['error', eventSubProcessTypedStartEvent],
  'fake-join': ['warn', fakeJoin],
  'label-required': ['error', labelRequired],
  'link-event': ['error', linkEvent],
  'no-complex-gateway': ['warn', noComplexGateway],
  'no-disconnected': ['error', noDisconnected],
  'no-duplicate-sequence-flows': ['error', noDuplicateSequenceFlows],
  'no-gateway-join-fork': ['warn', noGatewayJoinFork],
  'no-implicit-split': ['warn', noImplicitSplit],
  'no-implicit-end': ['error', noImplicitEnd],
  'no-implicit-start': ['error', noImplicitStart],
  'no-overlapping-elements': ['warn', noOverlappingElements],
  'single-blank-start-event': ['error', singleBlankStartEvent],
  'single-event-definition': ['error', singleEventDefinition],
  'start-event-required': ['error', startEventRequired],
  'sub-process-blank-start-event': ['error', subProcessBlankStartEvent],
  'superfluous-gateway': ['warn', superfluousGateway],
  'superfluous-termination': ['warn', superfluousTermination],
};

const cache: Record<string, unknown> = {};
const rules: Record<string, Level> = {};
for (const [name, [level, rule]] of Object.entries(RULES)) {
  cache[`rule:bpmnlint/${name}`] = rule;
  rules[name] = level;
}

/** Packed config in the shape bpmnlint and bpmn-js-bpmnlint expect. */
export const lintConfig = {
  config: { rules },
  resolver: new StaticResolver(cache),
};

/** Plain-English advice for each rule, written for analysts rather than developers. */
export const RULE_ADVICE: Record<string, string> = {
  'ad-hoc-sub-process': 'Ad-hoc sub-processes should contain only activities, without start or end events.',
  'conditional-flows': 'A flow leaving a gateway that splits on conditions needs a condition, or should be the default flow.',
  'end-event-required': 'Every process needs at least one end event, so readers can see how it finishes.',
  'event-based-gateway': 'An event-based gateway must be followed by catching events (message, timer...) or receive tasks.',
  'event-sub-process-typed-start-event': 'An event sub-process must start with a typed event (message, timer, error...).',
  'fake-join': 'Two flows enter this activity directly. Add a gateway to make the merge explicit.',
  'label-required': 'Name this element. Tasks: verb + noun. Gateways: a question. Events: a state ("Invoice received").',
  'link-event': 'Link events must come in matching throw/catch pairs with the same name.',
  'no-complex-gateway': 'Complex gateways are hard for readers to follow. Consider an exclusive or inclusive gateway plus an annotation.',
  'no-disconnected': 'This element is not connected to the flow.',
  'no-duplicate-sequence-flows': 'There are two identical flows between the same elements. Remove one.',
  'no-gateway-join-fork': 'This gateway both merges and splits. Use two gateways so each does one job.',
  'no-implicit-split': 'Several flows leave this activity directly. Add a gateway to show whether it is an AND or an XOR split.',
  'no-implicit-end': 'This element has no outgoing flow. End the path with an explicit end event.',
  'no-implicit-start': 'This element has no incoming flow. Start the path with an explicit start event.',
  'no-overlapping-elements': 'Elements overlap on the canvas. Move them apart for readability.',
  'single-blank-start-event': 'Use only one blank start event per process; give extra ones a trigger type.',
  'single-event-definition': 'This event has more than one trigger. Use a multiple event or split it up.',
  'start-event-required': 'Every process needs a start event that shows what triggers it.',
  'sub-process-blank-start-event': 'A sub-process must start with a blank (untyped) start event.',
  'superfluous-gateway': 'This gateway has one way in and one way out, so it does nothing. Remove it.',
  'superfluous-termination': 'A terminate end event is not needed here; a normal end event does the same.',
};

export interface LintIssue {
  id: string;
  message: string;
  category: 'error' | 'warn' | 'info' | 'rule-error';
  rule: string;
}

/** Issues keyed by element id, as reported by bpmnlint. */
export type LintResults = Record<string, LintIssue[]>;
