import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { AlertCircle, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import BpmnPreview from '../components/BpmnPreview';
import { INDUSTRIES, SAMPLES, loadSampleXml, type Industry, type Sample } from '../lib/bpmn/samples';

const BADGE: Record<Industry, string> = {
  Banking: 'bg-blue-50 text-blue-700',
  Fintech: 'bg-violet-50 text-violet-700',
  Insurance: 'bg-emerald-50 text-emerald-700',
  Retail: 'bg-amber-50 text-amber-800',
  Finance: 'bg-slate-100 text-slate-700',
  HR: 'bg-rose-50 text-rose-700',
};

export default function ExamplesPage() {
  const [industry, setIndustry] = useState<Industry | 'All'>('All');
  const shown = SAMPLES.filter((s) => industry === 'All' || s.industry === industry);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold text-indigo-600">Process library</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Industry examples</h1>
        <p className="mt-3 text-slate-600">
          As-is processes from banking, fintech, insurance and more, each with the pain points an analyst would raise. Open one in the studio, or use{' '}
          <strong>Improve with AI</strong> to start a redesign conversation.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {(['All', ...INDUSTRIES] as const).map((i) => (
          <button
            key={i}
            onClick={() => setIndustry(i)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              industry === i ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {i}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {shown.map((s) => (
          <ExampleCard key={s.id} sample={s} />
        ))}
      </div>
    </div>
  );
}

function ExampleCard({ sample }: { sample: Sample }) {
  const [xml, setXml] = useState<string | null>(null);
  useEffect(() => {
    loadSampleXml(sample).then(setXml).catch(() => undefined);
  }, [sample]);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 bg-slate-50/60">
        {xml ? <BpmnPreview xml={xml} maxZoom={0.8} className="h-56" /> : <div className="h-56" />}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-semibold">{sample.name}</h2>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE[sample.industry]}`}>{sample.industry}</span>
        </div>
        <p className="mt-1.5 text-sm text-slate-600">{sample.description}</p>
        {sample.painPoints.length > 0 && (
          <>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Pain points</p>
            <ul className="mt-1.5 space-y-1.5 text-sm text-slate-700">
              {sample.painPoints.map((p) => (
                <li key={p} className="flex gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /> {p}
                </li>
              ))}
            </ul>
          </>
        )}
        {sample.improvements && (
          <>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Improvements</p>
            <ul className="mt-1.5 space-y-1.5 text-sm text-slate-700">
              {sample.improvements.map((p) => (
                <li key={p} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {p}
                </li>
              ))}
            </ul>
            <Link to="/case-study" className="mt-3 text-sm font-medium text-indigo-600 hover:underline">
              Read the case study →
            </Link>
          </>
        )}
        <div className="mt-auto flex flex-wrap gap-2 pt-5">
          {sample.painPoints.length > 0 && (
            <Link
              to={`/studio?sample=${sample.id}&improve=1`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-sm font-semibold text-white hover:from-indigo-500 hover:to-violet-500"
            >
              <Sparkles className="h-4 w-4" /> Improve with AI
            </Link>
          )}
          <Link
            to={`/studio?sample=${sample.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Open in studio <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
