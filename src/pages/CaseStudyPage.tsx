import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Info } from 'lucide-react';
import BpmnPreview from '../components/BpmnPreview';
import { SAMPLES, loadSampleXml } from '../lib/bpmn/samples';
import { SITE } from '../config/site';

const PAIN_POINTS = [
  {
    pain: 'Provisional credit is sometimes late',
    cause: 'Credit is a manual task, done only after a manual eligibility review, with no deadline visible to the team.',
    impact: 'Regulatory breach risk and unhappy customers.',
  },
  {
    pain: 'Scheme deadlines tracked in a spreadsheet',
    cause: 'Nobody is notified when the card scheme responds; the portal is checked once a week.',
    impact: 'Missed response windows and lost chargebacks.',
  },
  {
    pain: 'Customers keep calling for updates',
    cause: 'The customer hears nothing between "dispute logged" and the final email.',
    impact: 'Avoidable contact volume for support.',
  },
  {
    pain: 'Disputes arrive by phone and email',
    cause: 'No self-service channel, so support re-keys every dispute into the case system.',
    impact: 'Handling time and keying errors.',
  },
];

const DECISIONS = [
  {
    change: 'Raise disputes in the app; fetch transaction details automatically',
    construct: 'Message start event + service task',
    fixes: 'Removes re-keying; the data is complete from the start.',
  },
  {
    change: 'Eligibility checked by rules, not by hand',
    construct: 'Business rule task + exclusive gateway',
    fixes: 'Consistent decisions in seconds; only edge cases need people.',
  },
  {
    change: 'Credit, chargeback and customer update start at the same time',
    construct: 'Parallel gateway (AND split)',
    fixes: 'Provisional credit no longer waits behind other work, so the deadline is met by design.',
  },
  {
    change: 'Wait for whichever comes first: the scheme’s decision or the deadline',
    construct: 'Event-based gateway + message and timer catch events',
    fixes: 'Replaces the weekly portal check and the spreadsheet; overdue cases escalate automatically.',
  },
  {
    change: 'A dedicated customer communications lane',
    construct: 'Lane + send tasks',
    fixes: 'Makes every customer touchpoint visible, so status updates can’t be forgotten.',
  },
];

const KPIS = [
  ['Time from dispute to provisional credit', 'Days (manual)', 'Same day (automatic)'],
  ['Disputes credited within the regulatory deadline', 'Not measured', '100%'],
  ['Customer status calls per dispute', 'Several', 'Fewer than 0.5'],
  ['Manual tasks per eligible dispute', '6', '0 (1 if escalated to arbitration)'],
];

function Diagram({ id, height }: { id: string; height: string }) {
  const [xml, setXml] = useState<string | null>(null);
  useEffect(() => {
    const sample = SAMPLES.find((s) => s.id === id)!;
    loadSampleXml(sample).then(setXml).catch(() => undefined);
  }, [id]);
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {xml ? <BpmnPreview xml={xml} maxZoom={0.9} className={height} /> : <div className={height} />}
      <div className="flex justify-end border-t border-slate-100 px-4 py-2">
        <Link to={`/studio?sample=${id}`} className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">
          Open in studio <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

export default function CaseStudyPage() {
  return (
    <article className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold text-indigo-600">Case study · Fintech · Process redesign</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">Redesigning card payment disputes</h1>
      <p className="mt-4 max-w-3xl text-lg text-slate-600">
        How I took a manual, email-driven chargeback process and redesigned it in BPMN 2.0 so that provisional credit, scheme deadlines and customer updates are
        handled by the process itself rather than by people remembering.
      </p>
      <p className="mt-6 flex max-w-3xl gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        An illustrative scenario based on common industry practice, not a client engagement. The targets below are design goals, not measured results.
      </p>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">1. Context</h2>
        <p className="mt-3 text-slate-700">
          When a customer disputes a card payment, the bank must investigate, often give the customer a provisional credit while it does, and raise a chargeback
          with the card scheme (Visa or Mastercard). Rules such as the US Regulation E set tight deadlines for this, and every dispute involves customer support,
          a disputes team and finance. That combination of deadlines, hand-offs and external parties makes it a good fit for BPMN.
        </p>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">2. The as-is process</h2>
        <p className="mt-3 text-slate-700">
          Seven of the steps are user tasks, the scheme portal is checked weekly, and the customer is contacted only at the very end.
        </p>
        <div className="mt-6">
          <Diagram id="card-dispute" height="h-80" />
        </div>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Pain point</th>
                <th className="px-4 py-3">Root cause</th>
                <th className="px-4 py-3">Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PAIN_POINTS.map((p) => (
                <tr key={p.pain}>
                  <td className="px-4 py-3 font-medium text-slate-800">{p.pain}</td>
                  <td className="px-4 py-3 text-slate-600">{p.cause}</td>
                  <td className="px-4 py-3 text-slate-600">{p.impact}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">3. Approach</h2>
        <ol className="mt-4 space-y-3 text-slate-700">
          {[
            ['Map the current state.', 'Modelled the as-is process with one lane per team, so every hand-off shows up as a flow crossing a lane.'],
            ['Find root causes, not symptoms.', 'For each pain point I asked "why?" until I reached a design cause, such as a manual task or a missing event.'],
            ['Use BPMN events for time and waiting.', 'Deadlines and "waiting for someone else" are the main sources of delay, so they became explicit timer and message events.'],
            ['Check quality as I go.', 'Both models pass BPMN Studio’s quality check (bpmnlint) with no errors or warnings.'],
            ['Write it up for sign-off.', 'Turned the agreed changes into a requirements summary with MoSCoW priorities and KPIs, using the studio’s export.'],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700">{i + 1}</span>
              <span>
                <strong>{title}</strong> {text}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">4. The to-be process</h2>
        <p className="mt-3 text-slate-700">
          The redesign moves routine work to the platform and lets BPMN events drive the timeline. People handle only what needs judgement: arbitration.
        </p>
        <div className="mt-6">
          <Diagram id="card-dispute-tobe" height="h-96" />
        </div>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Design change</th>
                <th className="px-4 py-3">BPMN construct</th>
                <th className="px-4 py-3">What it fixes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DECISIONS.map((d) => (
                <tr key={d.change}>
                  <td className="px-4 py-3 font-medium text-slate-800">{d.change}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700">{d.construct}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{d.fixes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">5. How success would be measured</h2>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">KPI</th>
                <th className="px-4 py-3">As-is</th>
                <th className="px-4 py-3">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {KPIS.map(([k, before, after]) => (
                <tr key={k}>
                  <td className="px-4 py-3 font-medium text-slate-800">{k}</td>
                  <td className="px-4 py-3 text-slate-600">{before}</td>
                  <td className="px-4 py-3 font-medium text-emerald-700">{after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl font-bold tracking-tight">6. What I learned</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
          <li>
            <strong>Choosing between an event-based gateway and a timer boundary event.</strong> A boundary timer fits a deadline on work we do ourselves; an
            event-based gateway fits waiting for an outside party, where whichever event comes first decides the path.
          </li>
          <li>
            <strong>Lanes make hand-offs visible.</strong> Counting the flows that cross lanes in the as-is model was the quickest way to show stakeholders where
            time was lost.
          </li>
          <li>
            <strong>Not every parallel branch needs a join.</strong> The customer update and the provisional credit finish independently, so each has its own end
            event instead of an artificial join.
          </li>
          <li>
            <strong>Automatic quality checks catch real mistakes.</strong> bpmnlint flagged decision branches without conditions and a merge without a gateway in my
            first drafts.
          </li>
        </ul>
      </section>

      <section className="mt-14 rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 px-6 py-10 text-center text-white">
        <h2 className="text-2xl font-bold tracking-tight">Try it yourself</h2>
        <p className="mx-auto mt-2 max-w-xl text-slate-300">Open the as-is process in the studio and redesign it your way, with or without the AI analyst.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/studio?sample=card-dispute&improve=1" className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-100">
            Redesign the as-is process
          </Link>
          <Link to="/examples" className="rounded-xl border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
            More examples
          </Link>
        </div>
        <p className="mt-6 text-xs text-slate-400">Case study by {SITE.author}</p>
      </section>
    </article>
  );
}
