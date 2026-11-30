import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, BookOpen, CheckCircle2, FileDown, MessagesSquare, ScanLine, ShieldCheck, Workflow } from 'lucide-react';
import BpmnPreview from '../components/BpmnPreview';
import { SITE } from '../config/site';
import { INDUSTRIES, SAMPLES, loadSampleXml } from '../lib/bpmn/samples';

const STEPS = [
  { icon: ScanLine, title: 'Upload the current process', text: 'Drop a .bpmn file, or a screenshot or photo of a whiteboard, Visio or slide diagram.' },
  { icon: MessagesSquare, title: 'Discuss the requirements', text: 'An AI analyst restates the process, asks about stakeholders, exceptions and hand-offs, and suggests improvements.' },
  { icon: FileDown, title: 'Download valid BPMN 2.0', text: 'Generate the improved model, adjust it in the editor, and export .bpmn for Camunda, Signavio, Bizagi and other tools.' },
];

const FEATURES = [
  { icon: Workflow, title: 'Full BPMN editor', text: 'Drag-and-drop modelling with bpmn-js, the open-source engine behind Camunda Modeler.' },
  { icon: ShieldCheck, title: 'Checked before it reaches you', text: 'Every AI result is read with bpmn-moddle against the BPMN 2.0 schema, and given a layout automatically if one is missing.' },
  { icon: BookOpen, title: 'Symbol guide', text: 'All BPMN 2.0 symbols, drawn live, with plain-English meaning, business examples and modelling tips.' },
];

export default function HomePage() {
  const [sampleXml, setSampleXml] = useState<string | null>(null);
  useEffect(() => {
    loadSampleXml(SAMPLES.find((s) => s.id === 'invoice-approval')!)
      .then(setSampleXml)
      .catch(() => undefined);
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_50%_-10%,rgba(99,102,241,0.18),transparent)]" />
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(15,23,42,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.04)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/70 px-3 py-1 text-xs font-medium text-indigo-700">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" /> BPMN 2.0 · AI-assisted process analysis
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
              From whiteboard sketch to{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">clean BPMN</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
              Upload a process, talk through what your stakeholders need, and get an improved BPMN 2.0 model you can edit and download.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/studio" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500">
                Open the studio <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/symbols" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50">
                Browse BPMN symbols
              </Link>
            </div>
          </div>

          {/* Product preview */}
          <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-slate-200 bg-white/80 p-2 shadow-2xl shadow-slate-900/10 backdrop-blur">
            <div className="flex items-center gap-1.5 border-b border-slate-100 px-3 py-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
              <span className="ml-3 text-xs text-slate-400">invoice-approval.bpmn</span>
            </div>
            <div className="grid gap-2 p-2 md:grid-cols-[1fr_260px]">
              {sampleXml ? <BpmnPreview xml={sampleXml} maxZoom={1} className="h-72 rounded-xl bg-white" /> : <div className="h-72" />}
              <div className="hidden flex-col gap-2 rounded-xl bg-slate-50 p-3 text-xs md:flex">
                <div className="ml-6 rounded-xl rounded-br-sm bg-indigo-600 px-3 py-2 text-white">Invoices over 1,000 also need finance director sign-off.</div>
                <div className="mr-4 rounded-xl bg-white px-3 py-2 text-slate-700 shadow-sm">
                  Got it. Should the director approve after the budget manager, or can both approve in parallel?
                </div>
                <div className="mt-auto flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2 font-semibold text-white">
                  Generate BPMN
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <p className="text-center text-sm font-semibold text-indigo-600">How it works</p>
          <h2 className="mt-2 text-center text-3xl font-bold tracking-tight">Three steps, the way analysts already work</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="rounded-2xl border border-slate-200 p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-semibold text-slate-400">Step {i + 1}</span>
                </div>
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Industry examples */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 px-6 py-12 text-center text-white sm:px-12">
          <p className="text-sm font-semibold text-indigo-300">Process library</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Start from a real industry process</h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-300">
            Account opening with KYC, loan origination, card chargebacks, motor claims and more, each with documented pain points ready for an AI-assisted redesign.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {INDUSTRIES.map((i) => (
              <span key={i} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-slate-200">
                {i}
              </span>
            ))}
          </div>
          <Link to="/examples" className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-100">
            Browse examples <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <f.icon className="h-6 w-6 text-violet-600" />
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* About */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
          <p className="text-sm font-semibold text-indigo-600">About this project</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Built by {SITE.author}</h2>
          <p className="mt-4 text-slate-600">{SITE.authorBlurb}</p>
          <ul className="mx-auto mt-6 inline-flex flex-col gap-2 text-left text-sm text-slate-700">
            {['React, TypeScript and Vite front end', 'bpmn-js for modelling, bpmn-moddle for validation', 'Claude for vision and requirements analysis, behind a serverless API'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
