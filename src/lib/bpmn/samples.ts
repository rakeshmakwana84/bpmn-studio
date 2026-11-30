import { buildProcessXml, type ProcessSpec } from './processBuilder';

export type Industry = 'Banking' | 'Fintech' | 'Insurance' | 'Retail' | 'Finance' | 'HR';

export interface Sample {
  id: string;
  name: string;
  industry: Industry;
  description: string;
  /** As-is problems an analyst would raise: a starting point for the AI chat. */
  painPoints: string[];
  /** For redesigned (to-be) processes: what changed compared with the as-is. */
  improvements?: string[];
  /** Either a static file in /public/samples or a spec built in the browser. */
  url?: string;
  spec?: ProcessSpec;
}

const kycOnboarding: ProcessSpec = {
  id: 'Process_KYC',
  name: 'Retail account opening (KYC/AML)',
  participant: 'Retail bank',
  externals: [{ id: 'Customer', name: 'Customer' }],
  lanes: [
    { id: 'Lane_Onboarding', name: 'Onboarding team' },
    { id: 'Lane_Compliance', name: 'Compliance' },
    { id: 'Lane_Core', name: 'Core banking system' },
  ],
  nodes: [
    { id: 'Start', type: 'startEvent', event: 'message', name: 'Application received', lane: 'Lane_Onboarding', col: 0 },
    { id: 'Checks', type: 'serviceTask', name: 'Run ID, sanctions and PEP checks', lane: 'Lane_Core', col: 1 },
    { id: 'Passed', type: 'exclusiveGateway', name: 'Checks passed?', lane: 'Lane_Core', col: 2 },
    { id: 'EDD', type: 'userTask', name: 'Enhanced due diligence review', lane: 'Lane_Compliance', col: 3 },
    { id: 'RiskOk', type: 'exclusiveGateway', name: 'Risk acceptable?', lane: 'Lane_Compliance', col: 4 },
    { id: 'Decline', type: 'sendTask', name: 'Notify customer of decline', lane: 'Lane_Compliance', col: 5 },
    { id: 'Declined', type: 'endEvent', name: 'Application declined', lane: 'Lane_Compliance', col: 6 },
    { id: 'Merge', type: 'exclusiveGateway', lane: 'Lane_Core', col: 5 },
    { id: 'Open', type: 'serviceTask', name: 'Open account and issue card', lane: 'Lane_Core', col: 6 },
    { id: 'Welcome', type: 'sendTask', name: 'Send welcome pack', lane: 'Lane_Onboarding', col: 7 },
    { id: 'Opened', type: 'endEvent', name: 'Account opened', lane: 'Lane_Onboarding', col: 8 },
  ],
  flows: [
    { from: 'Start', to: 'Checks' },
    { from: 'Checks', to: 'Passed' },
    { from: 'Passed', to: 'Merge', name: 'Yes', isDefault: true },
    { from: 'Passed', to: 'EDD', name: 'Flagged' },
    { from: 'EDD', to: 'RiskOk' },
    { from: 'RiskOk', to: 'Merge', name: 'Yes' },
    { from: 'RiskOk', to: 'Decline', name: 'No' },
    { from: 'Decline', to: 'Declined' },
    { from: 'Merge', to: 'Open' },
    { from: 'Open', to: 'Welcome' },
    { from: 'Welcome', to: 'Opened' },
  ],
  messages: [
    { from: 'Customer', to: 'Start', name: 'Application' },
    { from: 'Welcome', to: 'Customer' },
  ],
};

const loanOrigination: ProcessSpec = {
  id: 'Process_Loan',
  name: 'Personal loan origination',
  participant: 'Lending bank',
  externals: [{ id: 'Applicant', name: 'Applicant' }],
  lanes: [
    { id: 'Lane_RM', name: 'Loan officer' },
    { id: 'Lane_Risk', name: 'Credit risk' },
    { id: 'Lane_Ops', name: 'Lending operations' },
  ],
  nodes: [
    { id: 'Start', type: 'startEvent', event: 'message', name: 'Loan application received', lane: 'Lane_RM', col: 0 },
    { id: 'Resubmit', type: 'exclusiveGateway', lane: 'Lane_RM', col: 1 },
    { id: 'Check', type: 'userTask', name: 'Check application completeness', lane: 'Lane_RM', col: 2 },
    { id: 'Complete', type: 'exclusiveGateway', name: 'Complete?', lane: 'Lane_RM', col: 3 },
    { id: 'RequestDocs', type: 'sendTask', name: 'Request missing documents', lane: 'Lane_RM', col: 4, row: 1 },
    { id: 'DocsIn', type: 'intermediateCatchEvent', event: 'message', name: 'Documents received', lane: 'Lane_RM', col: 5, row: 1 },
    { id: 'Score', type: 'serviceTask', name: 'Retrieve credit score', lane: 'Lane_Risk', col: 4 },
    { id: 'Assess', type: 'businessRuleTask', name: 'Assess affordability and risk grade', lane: 'Lane_Risk', col: 5 },
    { id: 'Grade', type: 'exclusiveGateway', name: 'Decision?', lane: 'Lane_Risk', col: 6 },
    { id: 'Manual', type: 'userTask', name: 'Manual underwriting', lane: 'Lane_Risk', col: 7, row: 1 },
    { id: 'Approved', type: 'exclusiveGateway', name: 'Approved?', lane: 'Lane_Risk', col: 8, row: 1 },
    { id: 'DeclineLetter', type: 'sendTask', name: 'Send decline letter', lane: 'Lane_Risk', col: 9, row: 1 },
    { id: 'Declined', type: 'endEvent', name: 'Loan declined', lane: 'Lane_Risk', col: 10, row: 1 },
    { id: 'Merge', type: 'exclusiveGateway', lane: 'Lane_Ops', col: 9 },
    { id: 'Offer', type: 'sendTask', name: 'Issue loan offer', lane: 'Lane_Ops', col: 11 },
    { id: 'Signed', type: 'intermediateCatchEvent', event: 'message', name: 'Signed offer received', lane: 'Lane_Ops', col: 12 },
    { id: 'Disburse', type: 'serviceTask', name: 'Disburse funds', lane: 'Lane_Ops', col: 13 },
    { id: 'Done', type: 'endEvent', name: 'Loan disbursed', lane: 'Lane_Ops', col: 14 },
  ],
  flows: [
    { from: 'Start', to: 'Resubmit' },
    { from: 'Resubmit', to: 'Check' },
    { from: 'Check', to: 'Complete' },
    { from: 'Complete', to: 'RequestDocs', name: 'No' },
    { from: 'RequestDocs', to: 'DocsIn' },
    { from: 'DocsIn', to: 'Resubmit' },
    { from: 'Complete', to: 'Score', name: 'Yes' },
    { from: 'Score', to: 'Assess' },
    { from: 'Assess', to: 'Grade' },
    { from: 'Grade', to: 'Merge', name: 'Auto-approve', isDefault: true },
    { from: 'Grade', to: 'Manual', name: 'Refer' },
    { from: 'Manual', to: 'Approved' },
    { from: 'Approved', to: 'Merge', name: 'Yes' },
    { from: 'Approved', to: 'DeclineLetter', name: 'No' },
    { from: 'DeclineLetter', to: 'Declined' },
    { from: 'Merge', to: 'Offer' },
    { from: 'Offer', to: 'Signed' },
    { from: 'Signed', to: 'Disburse' },
    { from: 'Disburse', to: 'Done' },
  ],
  messages: [
    { from: 'Applicant', to: 'Start' },
    { from: 'RequestDocs', to: 'Applicant' },
    { from: 'Applicant', to: 'DocsIn' },
    { from: 'Offer', to: 'Applicant', name: 'Offer' },
    { from: 'Applicant', to: 'Signed' },
  ],
};

/** As-is: manual, email-driven dispute handling (the "before" of the case study). */
const cardDispute: ProcessSpec = {
  id: 'Process_Dispute',
  name: 'Card payment dispute (as-is)',
  participant: 'Digital bank / card issuer',
  lanes: [
    { id: 'Lane_Support', name: 'Customer support' },
    { id: 'Lane_Disputes', name: 'Disputes team' },
    { id: 'Lane_Finance', name: 'Finance operations' },
  ],
  nodes: [
    { id: 'Start', type: 'startEvent', event: 'message', name: 'Dispute reported by phone or email', lane: 'Lane_Support', col: 0 },
    { id: 'Log', type: 'userTask', name: 'Log dispute in case system', lane: 'Lane_Support', col: 1 },
    { id: 'Review', type: 'userTask', name: 'Review eligibility manually', lane: 'Lane_Disputes', col: 2 },
    { id: 'Eligible', type: 'exclusiveGateway', name: 'Eligible?', lane: 'Lane_Disputes', col: 3 },
    { id: 'Explain', type: 'sendTask', name: 'Email decision to customer', lane: 'Lane_Support', col: 4 },
    { id: 'Rejected', type: 'endEvent', name: 'Dispute rejected', lane: 'Lane_Support', col: 5 },
    { id: 'Credit', type: 'userTask', name: 'Issue provisional credit manually', lane: 'Lane_Disputes', col: 4 },
    { id: 'Submit', type: 'userTask', name: 'Submit chargeback on scheme portal', lane: 'Lane_Disputes', col: 5 },
    { id: 'Monitor', type: 'userTask', name: 'Check scheme portal weekly', lane: 'Lane_Disputes', col: 6 },
    { id: 'Won', type: 'exclusiveGateway', name: 'Dispute won?', lane: 'Lane_Disputes', col: 7 },
    { id: 'Finalise', type: 'userTask', name: 'Mark credit as final', lane: 'Lane_Disputes', col: 8 },
    { id: 'Reverse', type: 'userTask', name: 'Reverse provisional credit', lane: 'Lane_Finance', col: 8 },
    { id: 'Merge', type: 'exclusiveGateway', lane: 'Lane_Support', col: 9 },
    { id: 'Notify', type: 'sendTask', name: 'Email outcome to customer', lane: 'Lane_Support', col: 10 },
    { id: 'Closed', type: 'endEvent', name: 'Dispute closed', lane: 'Lane_Support', col: 11 },
  ],
  flows: [
    { from: 'Start', to: 'Log' },
    { from: 'Log', to: 'Review' },
    { from: 'Review', to: 'Eligible' },
    { from: 'Eligible', to: 'Explain', name: 'No' },
    { from: 'Explain', to: 'Rejected' },
    { from: 'Eligible', to: 'Credit', name: 'Yes' },
    { from: 'Credit', to: 'Submit' },
    { from: 'Submit', to: 'Monitor' },
    { from: 'Monitor', to: 'Won' },
    { from: 'Won', to: 'Finalise', name: 'Yes', isDefault: true },
    { from: 'Won', to: 'Reverse', name: 'No' },
    { from: 'Finalise', to: 'Merge' },
    { from: 'Reverse', to: 'Merge' },
    { from: 'Merge', to: 'Notify' },
    { from: 'Notify', to: 'Closed' },
  ],
};

/** To-be: automated, event-driven redesign (the "after" of the case study). */
const cardDisputeToBe: ProcessSpec = {
  id: 'Process_Dispute_ToBe',
  name: 'Card payment dispute (to-be)',
  participant: 'Digital bank / card issuer',
  externals: [{ id: 'Scheme', name: 'Card scheme (Visa / Mastercard)' }],
  lanes: [
    { id: 'Lane_Comms', name: 'Customer communications' },
    { id: 'Lane_Disputes', name: 'Disputes team' },
    { id: 'Lane_Platform', name: 'Payments platform' },
  ],
  nodes: [
    { id: 'Start', type: 'startEvent', event: 'message', name: 'Dispute raised in app', lane: 'Lane_Comms', col: 0 },
    { id: 'Fetch', type: 'serviceTask', name: 'Fetch transaction details', lane: 'Lane_Platform', col: 1 },
    { id: 'Rules', type: 'businessRuleTask', name: 'Check eligibility rules', lane: 'Lane_Platform', col: 2 },
    { id: 'Eligible', type: 'exclusiveGateway', name: 'Eligible?', lane: 'Lane_Platform', col: 3 },
    { id: 'Explain', type: 'sendTask', name: 'Explain decision in app', lane: 'Lane_Comms', col: 4, row: 1 },
    { id: 'Rejected', type: 'endEvent', name: 'Dispute rejected', lane: 'Lane_Comms', col: 5, row: 1 },
    { id: 'Split', type: 'parallelGateway', lane: 'Lane_Platform', col: 6 },
    { id: 'Status', type: 'sendTask', name: 'Send in-app status update', lane: 'Lane_Comms', col: 7 },
    { id: 'StatusSent', type: 'endEvent', name: 'Customer updated', lane: 'Lane_Comms', col: 8 },
    { id: 'Submit', type: 'sendTask', name: 'Submit chargeback to scheme', lane: 'Lane_Disputes', col: 7 },
    { id: 'Credit', type: 'serviceTask', name: 'Issue provisional credit automatically', lane: 'Lane_Platform', col: 7 },
    { id: 'Credited', type: 'endEvent', name: 'Provisional credit issued', lane: 'Lane_Platform', col: 8 },
    { id: 'Wait', type: 'eventBasedGateway', lane: 'Lane_Disputes', col: 8 },
    { id: 'Decision', type: 'intermediateCatchEvent', event: 'message', name: 'Scheme decision received', lane: 'Lane_Disputes', col: 9 },
    { id: 'Timeout', type: 'intermediateCatchEvent', event: 'timer', name: '45 days, no response', lane: 'Lane_Disputes', col: 9, row: 1 },
    { id: 'Arbitration', type: 'userTask', name: 'Escalate to arbitration', lane: 'Lane_Disputes', col: 11, row: 1 },
    { id: 'Arbitrated', type: 'endEvent', name: 'Sent to arbitration', lane: 'Lane_Disputes', col: 12, row: 1 },
    { id: 'Won', type: 'exclusiveGateway', name: 'Dispute won?', lane: 'Lane_Disputes', col: 10 },
    { id: 'Finalise', type: 'serviceTask', name: 'Make credit permanent', lane: 'Lane_Disputes', col: 11 },
    { id: 'Reverse', type: 'serviceTask', name: 'Reverse provisional credit', lane: 'Lane_Platform', col: 11 },
    { id: 'Merge', type: 'exclusiveGateway', lane: 'Lane_Comms', col: 13 },
    { id: 'Notify', type: 'sendTask', name: 'Send outcome in app', lane: 'Lane_Comms', col: 14 },
    { id: 'Resolved', type: 'endEvent', name: 'Dispute resolved', lane: 'Lane_Comms', col: 15 },
  ],
  flows: [
    { from: 'Start', to: 'Fetch' },
    { from: 'Fetch', to: 'Rules' },
    { from: 'Rules', to: 'Eligible' },
    { from: 'Eligible', to: 'Explain', name: 'No' },
    { from: 'Explain', to: 'Rejected' },
    { from: 'Eligible', to: 'Split', name: 'Yes', isDefault: true },
    { from: 'Split', to: 'Status' },
    { from: 'Status', to: 'StatusSent' },
    { from: 'Split', to: 'Submit' },
    { from: 'Split', to: 'Credit' },
    { from: 'Credit', to: 'Credited' },
    { from: 'Submit', to: 'Wait' },
    { from: 'Wait', to: 'Decision' },
    { from: 'Wait', to: 'Timeout' },
    { from: 'Timeout', to: 'Arbitration' },
    { from: 'Arbitration', to: 'Arbitrated' },
    { from: 'Decision', to: 'Won' },
    { from: 'Won', to: 'Finalise', name: 'Yes', isDefault: true },
    { from: 'Won', to: 'Reverse', name: 'No' },
    { from: 'Finalise', to: 'Merge' },
    { from: 'Reverse', to: 'Merge' },
    { from: 'Merge', to: 'Notify' },
    { from: 'Notify', to: 'Resolved' },
  ],
  messages: [{ from: 'Scheme', to: 'Decision', name: 'Decision' }],
};

const motorClaim: ProcessSpec = {
  id: 'Process_Claim',
  name: 'Motor insurance claim (FNOL to settlement)',
  participant: 'Insurer',
  externals: [{ id: 'Policyholder', name: 'Policyholder' }],
  lanes: [
    { id: 'Lane_Handler', name: 'Claims handler' },
    { id: 'Lane_Adjuster', name: 'Loss adjuster' },
    { id: 'Lane_Fraud', name: 'Fraud team' },
    { id: 'Lane_Finance', name: 'Finance' },
  ],
  nodes: [
    { id: 'Start', type: 'startEvent', event: 'message', name: 'Claim reported (FNOL)', lane: 'Lane_Handler', col: 0 },
    { id: 'Cover', type: 'serviceTask', name: 'Validate policy cover', lane: 'Lane_Handler', col: 1 },
    { id: 'Covered', type: 'exclusiveGateway', name: 'Covered?', lane: 'Lane_Handler', col: 2 },
    { id: 'Declinature', type: 'sendTask', name: 'Send declinature letter', lane: 'Lane_Handler', col: 3, row: 1 },
    { id: 'Declined', type: 'endEvent', name: 'Claim declined', lane: 'Lane_Handler', col: 4, row: 1 },
    { id: 'Split', type: 'parallelGateway', lane: 'Lane_Adjuster', col: 3 },
    { id: 'Assess', type: 'userTask', name: 'Assess vehicle damage', lane: 'Lane_Adjuster', col: 4 },
    { id: 'Sla', type: 'boundaryEvent', event: 'timer', interrupting: false, name: '5 days', attachedTo: 'Assess', lane: 'Lane_Adjuster', col: 4 },
    { id: 'Chase', type: 'sendTask', name: 'Chase loss adjuster', lane: 'Lane_Adjuster', col: 5, row: 1 },
    { id: 'Chased', type: 'endEvent', name: 'Reminder sent', lane: 'Lane_Adjuster', col: 6, row: 1 },
    { id: 'Score', type: 'serviceTask', name: 'Run fraud scoring', lane: 'Lane_Fraud', col: 4 },
    { id: 'Join', type: 'parallelGateway', lane: 'Lane_Adjuster', col: 7 },
    { id: 'Fraud', type: 'exclusiveGateway', name: 'Fraud indicators?', lane: 'Lane_Handler', col: 8 },
    { id: 'Investigate', type: 'userTask', name: 'Special investigation', lane: 'Lane_Fraud', col: 9 },
    { id: 'Referred', type: 'endEvent', name: 'Referred to SIU', lane: 'Lane_Fraud', col: 10 },
    { id: 'Agree', type: 'userTask', name: 'Agree settlement amount', lane: 'Lane_Handler', col: 9 },
    { id: 'Pay', type: 'serviceTask', name: 'Pay settlement', lane: 'Lane_Finance', col: 10 },
    { id: 'Settled', type: 'endEvent', name: 'Claim settled', lane: 'Lane_Finance', col: 11 },
  ],
  flows: [
    { from: 'Start', to: 'Cover' },
    { from: 'Cover', to: 'Covered' },
    { from: 'Covered', to: 'Declinature', name: 'No' },
    { from: 'Declinature', to: 'Declined' },
    { from: 'Covered', to: 'Split', name: 'Yes' },
    { from: 'Split', to: 'Assess' },
    { from: 'Split', to: 'Score' },
    { from: 'Sla', to: 'Chase' },
    { from: 'Chase', to: 'Chased' },
    { from: 'Assess', to: 'Join' },
    { from: 'Score', to: 'Join' },
    { from: 'Join', to: 'Fraud' },
    { from: 'Fraud', to: 'Investigate', name: 'Yes' },
    { from: 'Investigate', to: 'Referred' },
    { from: 'Fraud', to: 'Agree', name: 'No', isDefault: true },
    { from: 'Agree', to: 'Pay' },
    { from: 'Pay', to: 'Settled' },
  ],
  messages: [
    { from: 'Policyholder', to: 'Start', name: 'Claim' },
    { from: 'Declinature', to: 'Policyholder' },
  ],
};

const returns: ProcessSpec = {
  id: 'Process_Returns',
  name: 'Online returns and refunds',
  participant: 'Online retailer',
  externals: [{ id: 'Customer', name: 'Customer' }],
  lanes: [
    { id: 'Lane_CS', name: 'Customer service' },
    { id: 'Lane_WH', name: 'Warehouse' },
    { id: 'Lane_Fin', name: 'Finance' },
  ],
  nodes: [
    { id: 'Start', type: 'startEvent', event: 'message', name: 'Return requested', lane: 'Lane_CS', col: 0 },
    { id: 'Policy', type: 'businessRuleTask', name: 'Check return policy', lane: 'Lane_CS', col: 1 },
    { id: 'Within', type: 'exclusiveGateway', name: 'Within policy?', lane: 'Lane_CS', col: 2 },
    { id: 'DeclineRet', type: 'sendTask', name: 'Decline return', lane: 'Lane_CS', col: 3, row: 1 },
    { id: 'Declined', type: 'endEvent', name: 'Return declined', lane: 'Lane_CS', col: 4, row: 1 },
    { id: 'Label', type: 'sendTask', name: 'Send return label', lane: 'Lane_CS', col: 3 },
    { id: 'Wait', type: 'eventBasedGateway', lane: 'Lane_WH', col: 5 },
    { id: 'Parcel', type: 'intermediateCatchEvent', event: 'message', name: 'Parcel received', lane: 'Lane_WH', col: 6 },
    { id: 'Expiry', type: 'intermediateCatchEvent', event: 'timer', name: '30 days, no parcel', lane: 'Lane_WH', col: 6, row: 1 },
    { id: 'Expired', type: 'endEvent', name: 'Return expired', lane: 'Lane_WH', col: 7, row: 1 },
    { id: 'Inspect', type: 'manualTask', name: 'Inspect item', lane: 'Lane_WH', col: 7 },
    { id: 'Condition', type: 'exclusiveGateway', name: 'Condition OK?', lane: 'Lane_WH', col: 8 },
    { id: 'Full', type: 'serviceTask', name: 'Issue full refund', lane: 'Lane_Fin', col: 9 },
    { id: 'Partial', type: 'serviceTask', name: 'Issue partial refund', lane: 'Lane_Fin', col: 9, row: 1 },
    { id: 'Merge', type: 'exclusiveGateway', lane: 'Lane_Fin', col: 10 },
    { id: 'Confirm', type: 'sendTask', name: 'Confirm refund to customer', lane: 'Lane_CS', col: 11 },
    { id: 'Done', type: 'endEvent', name: 'Return completed', lane: 'Lane_CS', col: 12 },
  ],
  flows: [
    { from: 'Start', to: 'Policy' },
    { from: 'Policy', to: 'Within' },
    { from: 'Within', to: 'DeclineRet', name: 'No' },
    { from: 'DeclineRet', to: 'Declined' },
    { from: 'Within', to: 'Label', name: 'Yes', isDefault: true },
    { from: 'Label', to: 'Wait' },
    { from: 'Wait', to: 'Parcel' },
    { from: 'Wait', to: 'Expiry' },
    { from: 'Expiry', to: 'Expired' },
    { from: 'Parcel', to: 'Inspect' },
    { from: 'Inspect', to: 'Condition' },
    { from: 'Condition', to: 'Full', name: 'Yes', isDefault: true },
    { from: 'Condition', to: 'Partial', name: 'Damaged' },
    { from: 'Full', to: 'Merge' },
    { from: 'Partial', to: 'Merge' },
    { from: 'Merge', to: 'Confirm' },
    { from: 'Confirm', to: 'Done' },
  ],
  messages: [
    { from: 'Customer', to: 'Start' },
    { from: 'Label', to: 'Customer', name: 'Label' },
    { from: 'Customer', to: 'Parcel' },
    { from: 'Confirm', to: 'Customer' },
  ],
};

export const SAMPLES: Sample[] = [
  {
    id: 'kyc-onboarding',
    name: 'Retail account opening (KYC/AML)',
    industry: 'Banking',
    description: 'Identity, sanctions and PEP screening, with enhanced due diligence for flagged applicants.',
    painPoints: [
      'Application data is re-keyed manually from the onboarding form into core banking.',
      'Enhanced due diligence has no SLA, so flagged customers can wait over a week.',
      'Customers get no status update while their application is under review.',
    ],
    spec: kycOnboarding,
  },
  {
    id: 'loan-origination',
    name: 'Personal loan origination',
    industry: 'Banking',
    description: 'From application to disbursement, with automated decisioning and manual underwriting referrals.',
    painPoints: [
      'Incomplete applications loop back and forth by email, with no deadline for the applicant.',
      'Credit score is pulled only after the completeness check, delaying instant decisions.',
      'Signed offers are not chased, and some approved loans are never drawn down.',
    ],
    spec: loanOrigination,
  },
  {
    id: 'card-dispute',
    name: 'Card payment dispute (as-is)',
    industry: 'Fintech',
    description: 'Today’s manual chargeback process: disputes arrive by phone or email and every step is done by hand.',
    painPoints: [
      'Provisional credit is issued by hand and sometimes misses the regulatory deadline.',
      'The scheme portal is checked weekly and deadlines are tracked in a spreadsheet.',
      'Customers hear nothing until the end, so they call support repeatedly for updates.',
    ],
    spec: cardDispute,
  },
  {
    id: 'card-dispute-tobe',
    name: 'Card payment dispute (to-be)',
    industry: 'Fintech',
    description: 'The redesign from the case study: in-app disputes, automatic eligibility and credit, event-driven scheme tracking.',
    painPoints: [],
    improvements: [
      'Eligibility rules and provisional credit run automatically, so the regulatory deadline is met by design.',
      'An event-based gateway waits for the scheme’s decision, with a 45-day timer that escalates automatically.',
      'Customers get an in-app status update as soon as the dispute is accepted, and again at the outcome.',
    ],
    spec: cardDisputeToBe,
  },
  {
    id: 'motor-claim',
    name: 'Motor insurance claim',
    industry: 'Insurance',
    description: 'First notice of loss, cover validation, damage assessment and fraud scoring in parallel, then settlement.',
    painPoints: [
      'Low-value claims go through the same full assessment as high-value ones.',
      'Loss adjusters often miss the 5-day SLA, and chasing is manual.',
      'Policyholders are not told about progress until the claim is settled.',
    ],
    spec: motorClaim,
  },
  {
    id: 'returns-refunds',
    name: 'Online returns and refunds',
    industry: 'Retail',
    description: 'Return request, policy check, parcel tracking, inspection and full or partial refund.',
    painPoints: [
      'Refunds wait for manual inspection, even for low-value items.',
      'Customers cannot see where their return is.',
      'Damaged-item decisions vary between warehouse staff.',
    ],
    spec: returns,
  },
  {
    id: 'invoice-approval',
    name: 'Invoice approval',
    industry: 'Finance',
    description: 'Accounts payable registers supplier invoices; a budget manager approves large ones.',
    painPoints: [
      'Approvals sit in managers’ inboxes with no reminder or escalation.',
      'Duplicate invoices are not detected before payment.',
    ],
    url: '/samples/invoice-approval.bpmn',
  },
  {
    id: 'employee-onboarding',
    name: 'Employee onboarding',
    industry: 'HR',
    description: 'HR and IT prepare a new starter in parallel. The file has no layout: it is auto-laid out on open.',
    painPoints: [
      'Laptops are often not ready on the first day.',
      'No one owns the end-to-end process across HR, IT and the hiring manager.',
    ],
    url: '/samples/employee-onboarding.bpmn',
  },
];

export const INDUSTRIES: Industry[] = ['Banking', 'Fintech', 'Insurance', 'Retail', 'Finance', 'HR'];

const cache = new Map<string, string>();

export async function loadSampleXml(sample: Sample): Promise<string> {
  const hit = cache.get(sample.id);
  if (hit) return hit;
  const xml = sample.spec ? buildProcessXml(sample.spec) : await (await fetch(sample.url!)).text();
  cache.set(sample.id, xml);
  return xml;
}

/** A ready-to-send chat message asking the AI to improve a sample. */
export function improvementPrompt(sample: Sample): string {
  return (
    `This is our current "${sample.name}" process. Known pain points:\n` +
    sample.painPoints.map((p) => `- ${p}`).join('\n') +
    '\nHelp me redesign it to fix these.'
  );
}
