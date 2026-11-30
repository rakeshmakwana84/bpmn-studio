import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileUp,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Maximize,
  ShieldCheck,
  Undo2,
  Upload,
} from 'lucide-react';
import BpmnEditor, { type EditorHandle, type QualityIssue } from '../features/modeler/BpmnEditor';
import ChatPanel from '../features/chat/ChatPanel';
import QualityPanel, { qualityPrompt, qualityScore } from '../features/quality/QualityPanel';
import { SITE } from '../config/site';
import { requirementsToMarkdown } from '../lib/requirements';
import { ACCEPT, readUpload } from '../features/upload/readFile';
import {
  AccessDeniedError,
  generateBpmn,
  generateRequirements,
  getStoredPassword,
  lockAi,
  streamChat,
  unlockAi,
} from '../lib/api';
import { prepareBpmn } from '../lib/bpmn/prepare';
import { INDUSTRIES, SAMPLES, improvementPrompt, loadSampleXml, type Sample } from '../lib/bpmn/samples';
import { EMPTY_DIAGRAM } from '../lib/bpmn/templates';
import { downloadText, slugify } from '../lib/download';
import type { ChatMessage, GenerateResponse, ProcessImage, RequirementsDoc } from '../types/api';

interface UploadedImage {
  image: ProcessImage;
  previewUrl: string;
  name: string;
}

interface GenerationResult {
  response: GenerateResponse;
  warnings: string[];
  autoLaidOut: boolean;
  previousXml: string | null;
  undone: boolean;
}

export default function StudioPage() {
  const editor = useRef<EditorHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const [params, setParams] = useSearchParams();

  const [hasDiagram, setHasDiagram] = useState(false);
  const [fileName, setFileName] = useState('process');
  const [image, setImage] = useState<UploadedImage | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [locked, setLocked] = useState(() => !getStoredPassword());
  const [draftSeed, setDraftSeed] = useState<{ text: string; key: number }>();
  const [issues, setIssues] = useState<QualityIssue[]>([]);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [requirements, setRequirements] = useState<{ doc: RequirementsDoc; markdown: string } | null>(null);

  /** Shows API errors; a rejected password puts the lock screen back. */
  function showError(err: unknown) {
    if (err instanceof AccessDeniedError) setLocked(true);
    setError((err as Error).message);
  }

  const loadXml = useCallback(async (xml: string, name: string) => {
    setError(null);
    try {
      const prepared = await prepareBpmn(xml);
      const importWarnings = await editor.current!.importXml(prepared.xml);
      setHasDiagram(true);
      setFileName(slugify(name.replace(/\.(bpmn|xml)$/i, '')));
      const warnings = [...prepared.warnings, ...importWarnings];
      setNotice(
        prepared.autoLaidOut
          ? 'This file had no diagram layout, so one was generated automatically.'
          : warnings.length
            ? `Opened with ${warnings.length} warning(s): ${warnings[0]}`
            : null,
      );
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  const openSample = useCallback(
    async (sample: Sample, improve = false) => {
      await loadXml(await loadSampleXml(sample), sample.name);
      setResult(null);
      if (improve) setDraftSeed({ text: improvementPrompt(sample), key: Date.now() });
    },
    [loadXml],
  );

  // Open a sample from the URL, e.g. /studio?sample=card-dispute&improve=1
  useEffect(() => {
    const sample = SAMPLES.find((s) => s.id === params.get('sample'));
    if (!sample) return;
    void openSample(sample, params.get('improve') === '1');
    setParams({}, { replace: true });
  }, [params, setParams, openSample]);

  async function handleFile(file: File) {
    setError(null);
    try {
      const upload = await readUpload(file);
      if (upload.kind === 'bpmn') {
        await loadXml(upload.xml, upload.name);
      } else {
        setImage({ image: upload.image, previewUrl: upload.previewUrl, name: upload.name });
        setNotice('Screenshot attached. Chat about it, or press “Generate BPMN” to convert it.');
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  }

  async function currentXml(): Promise<string | undefined> {
    return hasDiagram ? editor.current!.getXml() : undefined;
  }

  function history(list: ChatMessage[]): ChatMessage[] {
    return list.filter((m) => m.content.trim() !== '');
  }

  async function send(text: string) {
    setError(null);
    const next: ChatMessage[] = [...messages, { role: 'user', content: text }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    setStreaming(true);
    const controller = new AbortController();
    abort.current = controller;
    try {
      await streamChat(
        { messages: history(next), bpmnXml: await currentXml(), image: image?.image },
        (delta) =>
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            copy[copy.length - 1] = { ...last, content: last.content + delta };
            return copy;
          }),
        controller.signal,
      );
    } catch (err) {
      if (!controller.signal.aborted) showError(err);
    } finally {
      setStreaming(false);
      abort.current = null;
      setMessages((prev) => history(prev));
    }
  }

  async function generate() {
    setError(null);
    setGenerating(true);
    const controller = new AbortController();
    abort.current = controller;
    try {
      let convo = history(messages);
      if (convo.length === 0) {
        convo = [
          {
            role: 'user',
            content: image
              ? 'Convert the process in the screenshot into BPMN 2.0, applying good modelling practice.'
              : 'Review the current diagram and improve it using BPMN best practice.',
          },
        ];
      }
      const previousXml = (await currentXml()) ?? null;
      const response = await generateBpmn({ messages: convo, bpmnXml: previousXml ?? undefined, image: image?.image }, controller.signal);
      const prepared = await prepareBpmn(response.bpmnXml);
      const importWarnings = await editor.current!.importXml(prepared.xml);
      setHasDiagram(true);
      setFileName(slugify(response.title));
      setNotice(null);
      setResult({
        response,
        warnings: [...prepared.warnings, ...importWarnings],
        autoLaidOut: prepared.autoLaidOut,
        previousXml,
        undone: false,
      });
    } catch (err) {
      if (!controller.signal.aborted) showError(err);
    } finally {
      setGenerating(false);
      abort.current = null;
    }
  }

  async function exportRequirements() {
    setError(null);
    setExporting(true);
    try {
      const doc = await generateRequirements({
        messages: history(messages),
        bpmnXml: await currentXml(),
        image: image?.image,
      });
      const markdown = requirementsToMarkdown(doc, SITE.author);
      setRequirements({ doc, markdown });
      downloadText(`${slugify(doc.title)}-requirements.md`, markdown, 'text/markdown');
    } catch (err) {
      showError(err);
    } finally {
      setExporting(false);
    }
  }

  async function undoGeneration() {
    if (!result) return;
    if (result.previousXml) await editor.current!.importXml(result.previousXml);
    else {
      await editor.current!.importXml(EMPTY_DIAGRAM);
      setHasDiagram(false);
    }
    setResult({ ...result, undone: true });
  }

  async function download(kind: 'bpmn' | 'svg') {
    if (kind === 'bpmn') downloadText(`${fileName}.bpmn`, await editor.current!.getXml(), 'application/xml');
    else downloadText(`${fileName}.svg`, await editor.current!.getSvg(), 'image/svg+xml');
  }

  async function newDiagram() {
    await loadXml(EMPTY_DIAGRAM, 'new-process');
    setResult(null);
  }

  const toolbarBtn =
    'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div className="h-full overflow-y-auto lg:overflow-hidden">
      <div className="mx-auto flex h-full max-w-[1600px] flex-col gap-3 p-3 sm:p-4">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-2 text-base font-semibold tracking-tight">
            Studio <span className="font-normal text-slate-400">/ {fileName}.bpmn</span>
          </h1>
          <button className={toolbarBtn} onClick={newDiagram}>
            <FilePlus2 className="h-4 w-4" /> New
          </button>
          <button className={toolbarBtn} onClick={() => fileInput.current?.click()}>
            <Upload className="h-4 w-4" /> Upload
          </button>
          <div className="relative">
            <button className={toolbarBtn} onClick={() => setSamplesOpen(!samplesOpen)} onBlur={() => setTimeout(() => setSamplesOpen(false), 150)}>
              Samples <ChevronDown className="h-4 w-4" />
            </button>
            {samplesOpen && (
              <div className="absolute left-0 top-full z-30 mt-1 max-h-[70vh] w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                {INDUSTRIES.map((industry) => (
                  <div key={industry}>
                    <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{industry}</p>
                    {SAMPLES.filter((s) => s.industry === industry).map((s) => (
                      <button
                        key={s.id}
                        className="block w-full rounded-lg px-3 py-1.5 text-left text-sm font-medium hover:bg-slate-50"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setSamplesOpen(false);
                          void openSample(s);
                        }}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                ))}
                <Link to="/examples" className="mt-1 block border-t border-slate-100 px-3 py-2 text-sm font-medium text-indigo-600 hover:underline">
                  Browse all examples with pain points →
                </Link>
              </div>
            )}
          </div>
          <div className="flex-1" />
          {hasDiagram && <QualityButton issues={issues} open={qualityOpen} onClick={() => setQualityOpen(!qualityOpen)} />}
          <button className={toolbarBtn} onClick={() => editor.current?.fit()} disabled={!hasDiagram} title="Fit diagram to screen">
            <Maximize className="h-4 w-4" />
          </button>
          <button className={toolbarBtn} onClick={() => download('svg')} disabled={!hasDiagram}>
            <ImageIcon className="h-4 w-4" /> SVG
          </button>
          <button
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => download('bpmn')}
            disabled={!hasDiagram}
          >
            <Download className="h-4 w-4" /> Download .bpmn
          </button>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
              e.target.value = '';
            }}
          />
        </div>

        {(error || notice) && (
          <div
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${
              error ? 'border-red-200 bg-red-50 text-red-800' : 'border-indigo-200 bg-indigo-50 text-indigo-900'
            }`}
          >
            {error ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <p className="flex-1">{error ?? notice}</p>
            <button className="text-xs underline opacity-70 hover:opacity-100" onClick={() => (error ? setError(null) : setNotice(null))}>
              Dismiss
            </button>
          </div>
        )}

        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_400px]">
          {/* Canvas */}
          <div
            className={`relative h-[60vh] overflow-hidden rounded-2xl border bg-white shadow-sm lg:h-auto ${
              dragging ? 'border-indigo-400 ring-4 ring-indigo-100' : 'border-slate-200'
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <BpmnEditor ref={editor} className="absolute inset-0" onQuality={setIssues} />
            {hasDiagram && qualityOpen && (
              <QualityPanel
                issues={issues}
                onFocus={(id) => editor.current?.focusElement(id)}
                onClose={() => setQualityOpen(false)}
                onAskAi={
                  locked
                    ? undefined
                    : () => {
                        setQualityOpen(false);
                        void send(qualityPrompt(issues));
                      }
                }
              />
            )}
            {!hasDiagram && (
              <div className="absolute inset-0 z-10 grid place-items-center bg-white/95 p-6">
                <div className="max-w-md text-center">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <FileUp className="h-7 w-7" />
                  </div>
                  <h2 className="mt-4 text-lg font-semibold">Start with a process</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Drop a <strong>.bpmn</strong> file or a <strong>screenshot</strong> of a process here. Or start a blank diagram and describe what you need in the chat.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500" onClick={() => fileInput.current?.click()}>
                      Upload file
                    </button>
                    <button className={toolbarBtn} onClick={newDiagram}>
                      Blank diagram
                    </button>
                    <button className={toolbarBtn} onClick={() => openSample(SAMPLES[0])}>
                      Try a sample
                    </button>
                  </div>
                  {image && <p className="mt-4 text-xs text-slate-500">Screenshot attached in the chat. Press “Generate BPMN” to convert it.</p>}
                </div>
              </div>
            )}
          </div>

          {/* Chat */}
          <div className="flex h-[80vh] min-h-0 flex-col lg:h-auto">
            <ChatPanel
              messages={messages}
              streaming={streaming}
              generating={generating}
              imagePreview={image?.previewUrl}
              imageName={image?.name}
              canGenerate={hasDiagram || !!image || messages.length > 0}
              exporting={exporting}
              onExportRequirements={exportRequirements}
              locked={locked}
              onUnlock={async (password) => {
                await unlockAi(password);
                setLocked(false);
                setError(null);
              }}
              onLock={() => {
                lockAi();
                setLocked(true);
              }}
              draftSeed={draftSeed}
              onSend={send}
              onStop={() => abort.current?.abort()}
              onGenerate={generate}
              onClear={() => {
                setMessages([]);
                setResult(null);
              }}
              onRemoveImage={() => setImage(null)}
            >
              {result && <ResultCard result={result} onUndo={undoGeneration} onDownload={() => download('bpmn')} />}
              {requirements && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-sm">
                  <p className="flex items-center gap-2 font-semibold text-indigo-900">
                    <FileText className="h-4 w-4" /> Requirements summary downloaded
                  </p>
                  <p className="mt-1 text-slate-700">
                    {requirements.doc.requirements.length} requirements, {requirements.doc.stakeholders.length} stakeholders,{' '}
                    {requirements.doc.openQuestions.length} open questions. Open the .md file in any editor, Word or Confluence.
                  </p>
                  <button
                    onClick={() =>
                      downloadText(`${slugify(requirements.doc.title)}-requirements.md`, requirements.markdown, 'text/markdown')
                    }
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <Download className="h-3.5 w-3.5" /> Download again
                  </button>
                </div>
              )}
            </ChatPanel>
          </div>
        </div>
      </div>
    </div>
  );
}

function QualityButton({ issues, open, onClick }: { issues: QualityIssue[]; open: boolean; onClick(): void }) {
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.length - errors;
  const score = qualityScore(issues);
  const dot = errors ? 'bg-red-500' : warnings ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium shadow-sm transition ${
        open ? 'border-indigo-300 bg-indigo-50 text-indigo-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      }`}
      title="BPMN quality check"
    >
      <ShieldCheck className="h-4 w-4" />
      Quality <span className="tabular-nums text-slate-500">{score}</span>
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {issues.length > 0 && (
        <span className="text-xs text-slate-500">
          {errors > 0 && `${errors} error${errors > 1 ? 's' : ''}`}
          {errors > 0 && warnings > 0 && ', '}
          {warnings > 0 && `${warnings} warning${warnings > 1 ? 's' : ''}`}
        </span>
      )}
    </button>
  );
}

function ResultCard({ result, onUndo, onDownload }: { result: GenerationResult; onUndo(): void; onDownload(): void }) {
  const { response, warnings, autoLaidOut, undone } = result;
  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
      <div className="flex items-center gap-2 font-semibold text-emerald-900">
        <CheckCircle2 className="h-4 w-4" /> {response.title}
      </div>
      <p className="mt-1.5 text-slate-700">{response.summary}</p>
      {response.changes.length > 0 && (
        <>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Changes</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
            {response.changes.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </>
      )}
      {response.assumptions.length > 0 && (
        <>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Assumptions to confirm</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
            {response.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </>
      )}
      {(autoLaidOut || warnings.length > 0) && (
        <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
          {autoLaidOut && 'Layout was generated automatically. '}
          {warnings.length > 0 && `${warnings.length} validation warning(s): ${warnings.slice(0, 2).join('; ')}`}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button onClick={onDownload} disabled={undone} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">
          <Download className="h-3.5 w-3.5" /> Download .bpmn
        </button>
        <button onClick={onUndo} disabled={undone} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <Undo2 className="h-3.5 w-3.5" /> {undone ? 'Restored previous' : 'Undo'}
        </button>
      </div>
    </div>
  );
}
