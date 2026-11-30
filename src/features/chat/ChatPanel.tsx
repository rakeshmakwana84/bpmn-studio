import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Bot, FileText, ImageIcon, Loader2, Lock, LockOpen, Sparkles, Square, Trash2, X } from 'lucide-react';
import { SITE } from '../../config/site';
import type { ChatMessage } from '../../types/api';
import Markdown from './Markdown';

const STARTERS = [
  'Convert my screenshot into a BPMN diagram',
  'Review this process and suggest improvements',
  'Help me model a new process from scratch',
];

interface Props {
  messages: ChatMessage[];
  streaming: boolean;
  generating: boolean;
  imagePreview?: string;
  imageName?: string;
  canGenerate: boolean;
  /** True while the requirements summary is being written. */
  exporting: boolean;
  onExportRequirements(): void;
  /** True until the visitor enters the AI access password. */
  locked: boolean;
  onUnlock(password: string): Promise<void>;
  onLock(): void;
  /** Text to place in the message box (e.g. from "Improve with AI"). */
  draftSeed?: { text: string; key: number };
  onSend(text: string): void;
  onStop(): void;
  onGenerate(): void;
  onClear(): void;
  onRemoveImage(): void;
  children?: React.ReactNode;
}

export default function ChatPanel(props: Props) {
  const { messages, streaming, generating, exporting, imagePreview, imageName, canGenerate, locked, draftSeed } = props;
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const busy = streaming || generating || exporting;

  useEffect(() => {
    if (draftSeed) setDraft(draftSeed.text);
  }, [draftSeed]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, generating, props.children]);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || busy || locked) return;
    props.onSend(text);
    setDraft('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <aside className="flex min-h-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 text-white">
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold leading-tight">AI process analyst</p>
            <p className="text-xs text-slate-500">Discuss requirements, then generate</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button onClick={props.onClear} disabled={busy} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40" title="New conversation">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {!locked && (
            <button onClick={props.onLock} disabled={busy} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40" title="Lock AI features">
              <LockOpen className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {locked ? (
        <UnlockForm onUnlock={props.onUnlock} />
      ) : (
      <>

      <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {imagePreview && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
            <div className="mb-2 flex items-center justify-between px-1 text-xs text-slate-500">
              <span className="flex items-center gap-1.5 truncate">
                <ImageIcon className="h-3.5 w-3.5" /> {imageName ?? 'Process screenshot'}
              </span>
              <button onClick={props.onRemoveImage} disabled={busy} className="rounded p-0.5 hover:bg-slate-200" title="Remove screenshot">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <img src={imagePreview} alt="Uploaded process screenshot" className="max-h-40 w-full rounded-lg object-contain" />
          </div>
        )}

        {messages.length === 0 && (
          <div className="py-4 text-center">
            <p className="text-sm text-slate-600">
              Tell me about the process, its stakeholders and what needs to change. I’ll ask questions, then you can generate the BPMN.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => props.onSend(s)} disabled={busy} className="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="ml-8 rounded-2xl rounded-br-md bg-indigo-600 px-3.5 py-2.5 text-sm text-white whitespace-pre-wrap">
              {m.content}
            </div>
          ) : (
            <div key={i} className="mr-4 text-sm leading-relaxed text-slate-800">
              {m.content ? <Markdown text={m.content} /> : <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
            </div>
          ),
        )}

        {props.children}
      </div>

      <div className="border-t border-slate-100 p-3">
        <button
          onClick={props.onGenerate}
          disabled={!canGenerate || busy}
          className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {generating ? 'Generating BPMN… (can take a minute)' : 'Generate BPMN'}
        </button>
        <button
          onClick={props.onExportRequirements}
          disabled={messages.length === 0 || busy}
          title={messages.length === 0 ? 'Discuss the requirements in the chat first' : 'Download a requirements summary for stakeholder sign-off'}
          className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          {exporting ? 'Writing requirements summary…' : 'Export requirements summary'}
        </button>
        <form onSubmit={submit} className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 focus-within:border-indigo-400 focus-within:bg-white">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={8000}
            placeholder="Describe stakeholders, requirements, pain points…"
            className="max-h-40 min-h-[2.5rem] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-slate-400"
          />
          {streaming ? (
            <button type="button" onClick={props.onStop} className="rounded-lg bg-slate-800 p-2 text-white" title="Stop">
              <Square className="h-4 w-4" />
            </button>
          ) : (
            <button type="submit" disabled={!draft.trim() || busy} className="rounded-lg bg-indigo-600 p-2 text-white disabled:opacity-40" title="Send">
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </form>
      </div>
      </>
      )}
    </aside>
  );
}

function UnlockForm({ onUnlock }: { onUnlock(password: string): Promise<void> }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password) return;
    setChecking(true);
    setError(null);
    try {
      await onUnlock(password);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Lock className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-semibold">AI features are password protected</h2>
      <p className="mt-1 text-sm text-slate-600">
        To keep this public demo affordable, the AI analyst needs an access password. The editor, examples and symbol guide are open to everyone.
      </p>
      <form onSubmit={submit} className="mt-5 flex w-full max-w-xs flex-col gap-2">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Access password"
          autoComplete="current-password"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
        />
        <button
          type="submit"
          disabled={!password || checking}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {checking && <Loader2 className="h-4 w-4 animate-spin" />} Unlock AI analyst
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
      <p className="mt-6 text-xs text-slate-400">
        Want to try it? Ask {SITE.author} for access
        {SITE.linkedinUrl ? (
          <>
            {' '}
            on{' '}
            <a href={SITE.linkedinUrl} target="_blank" rel="noreferrer" className="underline">
              LinkedIn
            </a>
          </>
        ) : null}
        .
      </p>
    </div>
  );
}
