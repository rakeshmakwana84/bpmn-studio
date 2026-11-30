import { useMemo, useState } from 'react';
import { Lightbulb, Search } from 'lucide-react';
import BpmnPreview from '../components/BpmnPreview';
import { CATEGORIES, SYMBOLS, type BpmnSymbol, type Level } from '../features/symbol-guide/symbols';

type LevelFilter = 'All' | Level;

export default function SymbolGuidePage() {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<LevelFilter>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SYMBOLS.filter(
      (s) =>
        (level === 'All' || s.level === level) &&
        (!q || `${s.name} ${s.summary} ${s.example}`.toLowerCase().includes(q)),
    );
  }, [query, level]);

  const sections = CATEGORIES.map((c) => ({ ...c, symbols: filtered.filter((s) => s.category === c.id) })).filter(
    (c) => c.symbols.length > 0,
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold text-indigo-600">Reference</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">BPMN 2.0 symbol guide</h1>
        <p className="mt-3 text-slate-600">
          Every symbol in the BPMN 2.0 process modelling notation, drawn live with bpmn-js. Start with the{' '}
          <strong>Core</strong> set: it covers most real-world process maps.
        </p>
      </div>

      <div className="sticky top-14 z-20 -mx-4 mt-6 border-b border-slate-200 bg-slate-50/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search symbols, e.g. timer, gateway, lane"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm shadow-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
            />
          </label>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {(['All', 'Core', 'Advanced'] as LevelFilter[]).map((l) => (
              <button
                key={l}
                onClick={() => setLevel(l)}
                className={`rounded-lg px-3 py-1 text-sm font-medium transition ${level === l ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="text-sm text-slate-500">{filtered.length} symbols</p>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav className="hidden lg:block">
          <ul className="sticky top-36 space-y-1 text-sm">
            {sections.map((c) => (
              <li key={c.id}>
                <a href={`#${c.id}`} className="flex justify-between rounded-lg px-2 py-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900">
                  {c.name} <span className="text-slate-400">{c.symbols.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-14">
          {sections.length === 0 && <p className="text-slate-500">No symbols match “{query}”.</p>}
          {sections.map((c) => (
            <section key={c.id} id={c.id} className="scroll-mt-36">
              <h2 className="text-xl font-bold tracking-tight">{c.name}</h2>
              <p className="mt-1 max-w-3xl text-sm text-slate-600">{c.description}</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {c.symbols.map((s) => (
                  <SymbolCard key={s.id} symbol={s} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function SymbolCard({ symbol }: { symbol: BpmnSymbol }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      <div className="border-b border-slate-100 bg-slate-50/60">
        {symbol.xml ? (
          <BpmnPreview xml={symbol.xml} className="h-36" />
        ) : (
          <p className="grid h-36 place-items-center px-6 text-center text-xs text-slate-400">Not drawn by bpmn-js (choreography / conversation diagrams)</p>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug">{symbol.name}</h3>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              symbol.level === 'Core' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {symbol.level}
          </span>
        </div>
        <p className="mt-1.5 text-sm text-slate-600">{symbol.summary}</p>
        <p className="mt-2 text-sm text-slate-500">
          <span className="font-medium text-slate-700">Example:</span> {symbol.example}
        </p>
        {symbol.tip && (
          <p className="mt-3 flex gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
            <Lightbulb className="h-3.5 w-3.5 shrink-0" /> {symbol.tip}
          </p>
        )}
      </div>
    </article>
  );
}
