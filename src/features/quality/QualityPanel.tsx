import { AlertTriangle, CheckCircle2, CircleAlert, Sparkles, X } from 'lucide-react';
import type { QualityIssue } from '../modeler/BpmnEditor';

interface Props {
  issues: QualityIssue[];
  onFocus(elementId: string): void;
  onClose(): void;
  /** Present when the AI is unlocked: asks the AI analyst to fix the issues. */
  onAskAi?: () => void;
}

/** Score out of 100: each error costs 10 points, each warning 3. */
export function qualityScore(issues: QualityIssue[]): number {
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.length - errors;
  return Math.max(0, 100 - errors * 10 - warnings * 3);
}

export function qualityPrompt(issues: QualityIssue[]): string {
  return (
    'The BPMN quality check found these issues in the current diagram:\n' +
    issues.map((i) => `- ${i.severity === 'error' ? 'Error' : 'Warning'} on "${i.label}": ${i.advice}`).join('\n') +
    '\nExplain briefly how you would fix them, then I will generate the corrected model.'
  );
}

export default function QualityPanel({ issues, onFocus, onClose, onAskAi }: Props) {
  const score = qualityScore(issues);
  const errors = issues.filter((i) => i.severity === 'error').length;
  const tone = score >= 90 ? 'text-emerald-600' : score >= 70 ? 'text-amber-600' : 'text-red-600';

  return (
    <div className="absolute right-3 top-3 z-20 flex max-h-[calc(100%-1.5rem)] w-[min(24rem,calc(100%-1.5rem))] flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
      <div className="flex items-start justify-between border-b border-slate-100 p-4">
        <div>
          <p className="text-sm font-semibold">Process quality check</p>
          <p className="mt-0.5 text-xs text-slate-500">BPMN 2.0 modelling rules, checked live with bpmnlint</p>
        </div>
        <div className="flex items-center gap-3">
          <p className={`text-2xl font-bold tabular-nums ${tone}`}>
            {score}
            <span className="text-xs font-medium text-slate-400">/100</span>
          </p>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {issues.length === 0 ? (
          <p className="flex items-center gap-2 p-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> No issues found. This model follows the checked BPMN rules.
          </p>
        ) : (
          <ul className="space-y-1">
            {issues.map((issue, i) => (
              <li key={`${issue.elementId}-${issue.rule}-${i}`}>
                <button onClick={() => onFocus(issue.elementId)} className="flex w-full gap-2.5 rounded-xl p-2.5 text-left hover:bg-slate-50">
                  {issue.severity === 'error' ? (
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  )}
                  <span className="text-sm">
                    <span className="font-medium text-slate-800">{issue.label}</span>
                    <span className="block text-slate-600">{issue.advice}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {issues.length > 0 && onAskAi && (
        <div className="border-t border-slate-100 p-3">
          <button
            onClick={onAskAi}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Sparkles className="h-4 w-4" /> Ask the AI analyst to fix {errors > 0 ? 'these' : 'the warnings'}
          </button>
        </div>
      )}
    </div>
  );
}
