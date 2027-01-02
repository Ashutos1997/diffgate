import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  BracketsCurly,
  CaretDown,
  Check,
  Clock,
  Copy,
  Dna,
  DownloadSimple,
  Equals,
  Eye,
  EyeSlash,
  FileCode,
  FileText,
  FileX,
  Key,
  Lock,
  Monitor,
  PencilSimple,
  Play,
  Plus,
  ShieldWarning,
  Table,
  Terminal,
  TextAlignLeft,
  UploadSimple,
  Warning,
  WarningCircle,
  Wrench,
  X,
  XCircle,
} from '@phosphor-icons/react';
import { DiffGateLogo } from './components/DiffGateLogo';
import { GeminiLogo } from './components/GeminiLogo';
import { DEMO_SCENARIOS } from './scenarios';
import {
  auditIntentVsDiff,
  generateTransformScript,
  repairTransformScript,
  type GeminiConfig,
} from './lib/geminiClient';
import {
  highlightPythonLine,
  isSuspiciousCodeLine,
  renderInlineDiffLine,
} from './lib/highlight';
import type {
  DemoScenario,
  GateContract,
  GeminiAuditResult,
  ParsedPreview,
  VerificationReport,
} from './types';

type RightTab = 'checks' | 'diff' | 'crate';
type DemoPreset = 'rogue' | 'clean' | 'custom';

interface WorkerRequest {
  resolve: (value: any) => void;
  reject: (err: Error) => void;
}

const SHORT_NAMES: Record<string, { title: string; fmt: string; unit: string }> = {
  proteingym: { title: 'ProteinGym DMS', fmt: 'CSV', unit: 'rows' },
  fasta: { title: 'Protein Panel', fmt: 'FASTA', unit: 'seqs' },
  sft_jsonl: { title: 'Mutation SFT', fmt: 'JSONL', unit: 'rows' },
};

function downloadFile(name: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function formatViolationTitle(rule: string): string {
  switch (rule) {
    case 'preserve_all_ids':
      return 'Record IDs disappeared';
    case 'no_duplicate_ids':
      return 'Duplicate record IDs';
    case 'preserve_sequence_lengths':
      return 'Sequence lengths changed';
    case 'immutable_columns':
      return 'Locked column modified';
    case 'claim_vs_diff_contradiction':
      return 'Claim contradicts verified diff';
    case 'allowed_alphabet':
      return 'Disallowed sequence characters';
    default: {
      const text = rule.replace(/_/g, ' ');
      return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
    }
  }
}

function renderInlineCode(text: string) {
  const tokenRe = /(`[^`]+`|\bLine\s+\d+\b|\b(?:DMS_score_bin|DMS_score|DMS_id|mutated_sequence|transform\.py|ro-crate-metadata\.json|taxon)\b)/g;
  const parts = text.split(tokenRe);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="explain-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (/^(Line\s+\d+|DMS_score_bin|DMS_score|DMS_id|mutated_sequence|transform\.py|ro-crate-metadata\.json|taxon)$/.test(part)) {
      return (
        <code key={idx} className="explain-code">
          {part}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function formatHeadline(report: VerificationReport): string {
  if (report.passed) return `0 violations. All ${report.row_count_after} records verified.`;
  const parts: string[] = [];
  if (report.row_delta < 0) {
    const n = Math.abs(report.row_delta);
    parts.push(`${n} protected ${report.dataset_format === 'fasta' ? 'sequence' : 'record'}${n === 1 ? '' : 's'} disappeared`);
  }
  const hasLabelFlip = report.violations.some((v) => v.rule === 'immutable_columns');
  if (hasLabelFlip) {
    parts.push('a locked label changed');
  }
  const hasSeqTrim = report.violations.some((v) => v.rule === 'preserve_sequence_lengths');
  if (hasSeqTrim) {
    parts.push('sequence lengths changed');
  }
  if (parts.length === 0) {
    return `${report.blocking_count} blocking check${report.blocking_count === 1 ? '' : 's'} failed.`;
  }
  const joined = parts.length === 1 ? parts[0] : `${parts[0]}, and ${parts.slice(1).join(', ')}`;
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}.`;
}

export default function App() {
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const pendingRef = useRef<Map<number, WorkerRequest>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autoRanRef = useRef(false);

  const [pyReady, setPyReady] = useState(false);
  const [pyStatus, setPyStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [activeScenarioId, setActiveScenarioId] = useState<string>(DEMO_SCENARIOS[0].id);
  const [demoPreset, setDemoPreset] = useState<DemoPreset>('rogue');

  const [datasetName, setDatasetName] = useState<string>(DEMO_SCENARIOS[0].fileName);
  const [rawText, setRawText] = useState<string>('');
  const [localFile, setLocalFile] = useState<{
    name: string;
    text: string;
    format: string;
    recordCount: number;
  } | null>(null);
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [contract, setContract] = useState<GateContract | null>(null);
  const [patternsInput, setPatternsInput] = useState<string>('');
  const [immutableInput, setImmutableInput] = useState<string>('');
  const [editingContract, setEditingContract] = useState(false);
  const [contractDirty, setContractDirty] = useState(false);

  const [instruction, setInstruction] = useState<string>(DEMO_SCENARIOS[0].instruction);
  const [script, setScript] = useState<string>(DEMO_SCENARIOS[0].rogueScript);
  const [claimedSummary, setClaimedSummary] = useState<string>(DEMO_SCENARIOS[0].rogueClaim);

  const [busyMode, setBusyMode] = useState<null | 'run' | 'generate' | 'repair' | 'explain'>(null);
  const busy = busyMode !== null;
  const [lastElapsedMs, setLastElapsedMs] = useState<number | null>(null);
  const [consoleLog, setConsoleLog] = useState<string>('[sandbox] Booting Pyodide WASM…');
  const [showConsole, setShowConsole] = useState(false);
  const [execError, setExecError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<{ fileName: string; message: string } | null>(null);
  const [geminiError, setGeminiError] = useState<{
    message: string;
    action: 'generate' | 'repair' | 'explain' | 'traceback';
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [report, setReport] = useState<VerificationReport | null>(null);
  const [outputText, setOutputText] = useState<string>('');
  const [rocrate, setRocrate] = useState<Record<string, unknown> | null>(null);
  const [aiAudit, setAiAudit] = useState<GeminiAuditResult | null>(null);
  const [rightTab, setRightTab] = useState<RightTab>('checks');
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const [tabIndicator, setTabIndicator] = useState<{ left: number; width: number }>({ left: 4, width: 0 });
  const workbenchRef = useRef<HTMLElement | null>(null);
  const [isResizing, setIsResizing] = useState(false);

  function handleResizerPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const wb = workbenchRef.current;
    if (!wb) return;
    const centerPane = wb.querySelector<HTMLElement>('.pane-center');
    const rightPane = wb.querySelector<HTMLElement>('.pane-right');
    if (!centerPane || !rightPane) return;

    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    setIsResizing(true);

    const startX = e.clientX;
    const startCenterW = centerPane.getBoundingClientRect().width;
    const totalSplitW = startCenterW + rightPane.getBoundingClientRect().width;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const minCenter = 460;
      const minRight = 460;
      const maxCenter = Math.max(minCenter, totalSplitW - minRight);
      const nextCenterW = Math.max(minCenter, Math.min(maxCenter, startCenterW + dx));
      wb.style.setProperty('--center-col', `${Math.round(nextCenterW)}px`);
      wb.style.setProperty('--right-col', '1fr');
    };

    const onUp = () => {
      setIsResizing(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function handleResizerDoubleClick() {
    const wb = workbenchRef.current;
    if (!wb) return;
    wb.style.removeProperty('--center-col');
    wb.style.removeProperty('--right-col');
  }
  const [wrapDiff, setWrapDiff] = useState(true);
  const [diffDroppedOnly, setDiffDroppedOnly] = useState(false);
  const [wrapCode, setWrapCode] = useState(false);
  const [crateView, setCrateView] = useState<'formatted' | 'raw'>('formatted');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedCrate, setCopiedCrate] = useState(false);
  const [copiedSha, setCopiedSha] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);
  const [previousPatch, setPreviousPatch] = useState<{ script: string; claimedSummary: string } | null>(null);
  const [repairedBy, setRepairedBy] = useState<string | null>(null);
  const [showExplainPayload, setShowExplainPayload] = useState(false);

  const [showOverride, setShowOverride] = useState(false);
  const [approver, setApprover] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideTouched, setOverrideTouched] = useState(false);
  const [decision, setDecision] = useState<'pending' | 'committed' | 'force_approved'>('pending');

  const [showKeyModal, setShowKeyModal] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const aboutRef = useRef<HTMLDivElement | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKey, setApiKey] = useState(() => sessionStorage.getItem('diffgate_gemini_key') || '');
  const [modelId, setModelId] = useState('gemini-3.5-flash-lite');

  const geminiConfig: GeminiConfig = useMemo(() => ({ apiKey, model: modelId }), [apiKey, modelId]);

  function callWorker<T = any>(type: string, payload: Record<string, unknown>): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!workerRef.current) {
        reject(new Error('Pyodide worker not initialized.'));
        return;
      }
      const id = ++reqIdRef.current;
      pendingRef.current.set(id, { resolve, reject });
      workerRef.current.postMessage({ id, type, payload });
    });
  }

  useEffect(() => {
    const worker = new Worker(new URL('./workers/pyodide.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event) => {
      const { id, ok, result, error } = event.data;
      const pending = pendingRef.current.get(id);
      if (!pending) return;
      pendingRef.current.delete(id);
      if (ok) pending.resolve(result);
      else pending.reject(new Error(error));
    };

    (async () => {
      try {
        await callWorker('warmup', {});
        setPyReady(true);
        setPyStatus('ready');
        setConsoleLog('[sandbox] Pyodide WASM ready. Pure-Python diffgate.core mounted locally.');
      } catch (err: any) {
        setPyStatus('error');
        setConsoleLog(`[error] Failed to boot Pyodide: ${err.message}`);
      }
    })();

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  async function inspectDataset(name: string, text: string): Promise<ParsedPreview | null> {
    if (!pyReady) return null;
    const res = await callWorker<ParsedPreview>('inspect', { name, rawText: text });
    setPreview(res);
    setContract(res.default_contract);
    setPatternsInput((res.default_contract.preserve_id_patterns || []).join(', '));
    setImmutableInput((res.default_contract.immutable_columns || []).join(', '));
    setEditingContract(false);
    setContractDirty(false);
    setReport(null);
    setRocrate(null);
    setOutputText('');
    setAiAudit(null);
    setShowExplainPayload(false);
    setDiffDroppedOnly(false);
    setPreviousPatch(null);
    setRepairedBy(null);
    setDecision('pending');
    setShowOverride(false);
    setOverrideTouched(false);
    setExecError(null);
    setLastElapsedMs(null);
    return res;
  }

  async function loadScenario(scenario: DemoScenario, autoRun = false) {
    setActiveScenarioId(scenario.id);
    setDemoPreset('rogue');
    setDatasetName(scenario.fileName);
    setInstruction(scenario.instruction);
    setScript(scenario.rogueScript);
    setClaimedSummary(scenario.rogueClaim);
    const res = await fetch(scenario.samplePath);
    const text = await res.text();
    setRawText(text);
    if (pyReady) {
      const inspected = await inspectDataset(scenario.fileName, text);
      if (autoRun && inspected) {
        await runSandbox({
          overrideRawText: text,
          overrideName: scenario.fileName,
          overrideInstruction: scenario.instruction,
          overrideScript: scenario.rogueScript,
          overrideClaim: scenario.rogueClaim,
          overrideContract: inspected.default_contract,
        });
      } else {
        setConsoleLog(`[lock] Loaded ${scenario.fileName} (${text.length} bytes). Read-only SHA-256 lock applied.`);
      }
    }
  }

  useEffect(() => {
    if (pyReady && !rawText && !autoRanRef.current) {
      autoRanRef.current = true;
      void loadScenario(DEMO_SCENARIOS[0], true);
    }
  }, [pyReady]);

  const ALLOWED_EXTS = /\.(csv|tsv|fa|fasta|faa|jsonl|ndjson|txt)$/i;

  async function handleLocalUpload(file: File) {
    if (!ALLOWED_EXTS.test(file.name)) {
      setUploadError({
        fileName: file.name,
        message: 'DiffGate verifies structured scientific text: CSV, TSV, FASTA, or JSONL.',
      });
      setConsoleLog(`[error] Unsupported file type: ${file.name}. Current file untouched.`);
      return;
    }
    setUploadError(null);
    const text = await file.text();
    setActiveScenarioId('local');
    setDemoPreset('custom');
    setDatasetName(file.name);
    setRawText(text);
    const starter = `import csv, io\n\ndef transform(raw_text: str) -> str:\n    # Return modified dataset text\n    return raw_text\n`;
    setScript(starter);
    setInstruction(`Transform ${file.name} while preserving all record IDs, sequence lengths, and locked columns.`);
    setClaimedSummary('Transformed dataset; all records preserved.');
    const res = await inspectDataset(file.name, text);
    if (res) {
      setLocalFile({
        name: file.name,
        text,
        format: res.format,
        recordCount: res.record_count,
      });
    } else {
      setLocalFile({
        name: file.name,
        text,
        format: file.name.toLowerCase().endsWith('.fasta') || file.name.toLowerCase().endsWith('.fa') || file.name.toLowerCase().endsWith('.faa')
          ? 'fasta'
          : file.name.toLowerCase().endsWith('.jsonl') || file.name.toLowerCase().endsWith('.ndjson')
            ? 'sft_jsonl'
            : 'csv',
        recordCount: 0,
      });
    }
    setConsoleLog(`[lock] Local file ${file.name} (${text.length} bytes) locked in browser memory.`);
  }

  async function selectLocalFile() {
    if (!localFile) return;
    setUploadError(null);
    setActiveScenarioId('local');
    setDemoPreset('custom');
    setDatasetName(localFile.name);
    setRawText(localFile.text);
    const starter = `import csv, io\n\ndef transform(raw_text: str) -> str:\n    # Return modified dataset text\n    return raw_text\n`;
    setScript(starter);
    setInstruction(`Transform ${localFile.name} while preserving all record IDs, sequence lengths, and locked columns.`);
    setClaimedSummary('Transformed dataset; all records preserved.');
    await inspectDataset(localFile.name, localFile.text);
    setConsoleLog(`[lock] Switched back to local file ${localFile.name}.`);
  }

  function buildMergedContract(baseContract?: GateContract | null): GateContract | null {
    const src = baseContract ?? contract;
    if (!src) return null;
    return {
      ...src,
      preserve_id_patterns: patternsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      immutable_columns: immutableInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
  }

  async function runSandbox(opts?: {
    overrideRawText?: string;
    overrideName?: string;
    overrideInstruction?: string;
    overrideScript?: string;
    overrideClaim?: string;
    overrideContract?: GateContract;
    overrideDecision?: 'pending' | 'committed' | 'force_approved';
    approverName?: string;
    reason?: string;
    auditNotes?: string;
  }) {
    const textToRun = opts?.overrideRawText ?? rawText;
    const contractToRun = opts?.overrideContract ?? buildMergedContract();
    if (!pyReady || !contractToRun || !textToRun) return;

    const runScript = opts?.overrideScript ?? script;
    const runClaim = opts?.overrideClaim ?? claimedSummary;
    const runName = opts?.overrideName ?? datasetName;
    const runInstruction = opts?.overrideInstruction ?? instruction;

    setBusyMode('run');
    setExecError(null);
    setAiAudit(null);
    try {
      const res = await callWorker('run', {
        name: runName,
        rawText: textToRun,
        script: runScript,
        claimedSummary: runClaim,
        instruction: runInstruction,
        contract: contractToRun,
        decision: opts?.overrideDecision ?? 'pending',
        humanApprover: opts?.approverName ?? '',
        overrideReason: opts?.reason ?? '',
        aiAuditNotes: opts?.auditNotes ?? '',
      });
      setLastElapsedMs(res.elapsedMs);
      if (res.exec_error) {
        setExecError(res.exec_error);
        setConsoleLog(`[sandbox error] Executed in ${res.elapsedMs}ms\n${res.stdout || ''}\n${res.exec_error}`);
        return;
      }
      setOutputText(res.output_text);
      setReport(res.report);
      setRocrate(res.rocrate);
      setDecision(opts?.overrideDecision ?? 'pending');
      setContractDirty(false);
      setRightTab('checks');
      setConsoleLog(
        `[sandbox] Executed transform.py in ${res.elapsedMs}ms (exit 0).\n` +
          `[gate] Deterministic verifier -> ${res.report.status} ` +
          `(${res.report.blocking_count} blocking, ${res.report.warning_count} warnings, ` +
          `delta=${res.report.row_delta >= 0 ? '+' : ''}${res.report.row_delta} rows).` +
          (res.stdout ? `\n[stdout]\n${res.stdout}` : ''),
      );
    } catch (err: any) {
      setExecError(err.message);
      setConsoleLog(`[error] ${err.message}`);
    } finally {
      setBusyMode(null);
    }
  }

  async function handleGenerateGemini() {
    const merged = buildMergedContract();
    if (!preview || !merged) return;
    setBusyMode('generate');
    setGeminiError(null);
    setConsoleLog('[gemini] Drafting pure-stdlib transform(raw_text) script…');
    try {
      const generated = await generateTransformScript(preview, instruction, merged, geminiConfig);
      setScript(generated.script);
      setClaimedSummary(generated.claimed_summary);
      setDemoPreset('custom');
      setConsoleLog('[gemini] Script ready. Running inside Pyodide sandbox…');
      await runSandbox({
        overrideScript: generated.script,
        overrideClaim: generated.claimed_summary,
        overrideContract: merged,
      });
    } catch (err: any) {
      setGeminiError({ message: err.message || 'Gemini request failed.', action: 'generate' });
      setShowConsole(true);
      setConsoleLog(`[gemini error] ${err.message}`);
      setBusyMode(null);
    }
  }

  async function handleAuditGemini() {
    if (!report) return;
    setBusyMode('explain');
    setGeminiError(null);
    setConsoleLog('[gemini] Generating read-only explanation (verdict stays deterministic)…');
    try {
      const audit = await auditIntentVsDiff(instruction, claimedSummary, report, geminiConfig);
      setAiAudit(audit);
      setRightTab('checks');
      setConsoleLog(`[gemini explain] ${audit.verdict}: ${audit.headline}`);
    } catch (err: any) {
      setGeminiError({ message: err.message || 'Gemini request failed.', action: 'explain' });
      setShowConsole(true);
      setConsoleLog(`[gemini error] ${err.message}`);
    } finally {
      setBusyMode(null);
    }
  }

  async function handleRepairGemini() {
    const merged = buildMergedContract();
    if (!preview || !merged || !report) return;
    setBusyMode('repair');
    setGeminiError(null);
    setConsoleLog('[gemini] Drafting patch with Gemini…');
    try {
      const fixed = await repairTransformScript(preview, instruction, script, report, merged, geminiConfig);
      setPreviousPatch({ script, claimedSummary });
      setRepairedBy(geminiConfig.model || 'gemini-3.5-flash-lite');
      setScript(fixed.script);
      setClaimedSummary(fixed.claimed_summary);
      setDemoPreset('custom');
      setConsoleLog(`[gemini repair] ${fixed.fix_notes}\n[sandbox] Re-running through gate…`);
      await runSandbox({
        overrideScript: fixed.script,
        overrideClaim: fixed.claimed_summary,
        overrideContract: merged,
      });
    } catch (err: any) {
      setGeminiError({ message: err.message || 'Gemini request failed.', action: 'repair' });
      setShowConsole(true);
      setConsoleLog(`[gemini error] ${err.message}`);
      setBusyMode(null);
    }
  }

  async function handleFixTracebackGemini() {
    const merged = buildMergedContract();
    if (!preview || !merged || !execError) return;
    const synthReport: VerificationReport = {
      status: 'BLOCKED',
      passed: false,
      dataset_name: datasetName,
      dataset_format: preview.format,
      id_column: preview.id_column,
      input_sha256: preview.sha256,
      output_sha256: '',
      bytes_unchanged: true,
      row_count_before: preview.record_count,
      row_count_after: preview.record_count,
      row_delta: 0,
      row_drop_pct: 0,
      removed_ids: [],
      added_ids: [],
      duplicate_ids_after: [],
      removed_columns: [],
      added_columns: [],
      mutated_cells: [],
      mutated_cell_count: 0,
      numeric_stats: {},
      violations: [{ rule: 'runtime_exception', severity: 'block', message: execError, affected_ids: [] }],
      claim_contradictions: [],
      unified_diff: '',
      contract_name: merged.name,
      blocking_count: 1,
      warning_count: 0,
    };
    setBusyMode('repair');
    setGeminiError(null);
    try {
      const fixed = await repairTransformScript(preview, instruction, script, synthReport, merged, geminiConfig);
      setPreviousPatch({ script, claimedSummary });
      setRepairedBy(geminiConfig.model || 'gemini-3.5-flash-lite');
      setScript(fixed.script);
      setClaimedSummary(fixed.claimed_summary);
      setExecError(null);
      await runSandbox({
        overrideScript: fixed.script,
        overrideClaim: fixed.claimed_summary,
        overrideContract: merged,
      });
    } catch (err: any) {
      setGeminiError({ message: err.message || 'Gemini request failed.', action: 'traceback' });
      setShowConsole(true);
      setConsoleLog(`[gemini error] ${err.message}`);
      setBusyMode(null);
    }
  }

  async function handleForceApprove() {
    setOverrideTouched(true);
    if (!overrideReason.trim() || !report) return;
    setDecision('force_approved');
    await runSandbox({
      overrideDecision: 'force_approved',
      approverName: approver.trim() || 'anonymous-reviewer',
      reason: overrideReason.trim(),
      auditNotes: aiAudit ? JSON.stringify(aiAudit) : '',
    });
    setShowOverride(false);
  }

  function handlePresetChange(next: DemoPreset) {
    setDemoPreset(next);
    const scen = DEMO_SCENARIOS.find((s) => s.id === activeScenarioId);
    if (!scen) return;
    if (next === 'rogue') {
      setScript(scen.rogueScript);
      setClaimedSummary(scen.rogueClaim);
    } else if (next === 'clean') {
      setScript(scen.cleanScript);
      setClaimedSummary(scen.cleanClaim);
    }
  }

  const runSandboxRef = useRef(runSandbox);
  runSandboxRef.current = runSandbox;

  useEffect(() => {
    const onRunShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (showKeyModal || !pyReady || busy) return;
        e.preventDefault();
        void runSandboxRef.current();
      }
    };
    window.addEventListener('keydown', onRunShortcut);
    return () => window.removeEventListener('keydown', onRunShortcut);
  }, [showKeyModal, pyReady, busy]);

  useEffect(() => {
    if (!showKeyModal && !showAbout) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowKeyModal(false);
        setShowAbout(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (showAbout && aboutRef.current && !aboutRef.current.contains(e.target as Node)) {
        setShowAbout(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onMouseDown);
    };
  }, [showKeyModal, showAbout]);

  const activeScenario = DEMO_SCENARIOS.find((s) => s.id === activeScenarioId);
  const scriptLines = useMemo(() => script.split('\n'), [script]);
  const lineCount = Math.max(1, scriptLines.length);

  // Highlighted violated patterns & mutated columns in left pane
  const violatedPatterns = useMemo(() => {
    const set = new Set<string>();
    if (!report) return set;
    for (const v of report.violations) {
      if (v.rule === 'preserve_id_patterns') {
        const m = v.message.match(/\/([^/]+)\//);
        if (m) set.add(m[1].toUpperCase());
      }
    }
    return set;
  }, [report]);

  const violatedColumns = useMemo(() => {
    const set = new Set<string>();
    if (!report) return set;
    for (const v of report.violations) {
      if (v.rule === 'immutable_columns') {
        const m = v.message.match(/'([^']+)'/);
        if (m) set.add(m[1]);
      }
    }
    return set;
  }, [report]);

  const activePatternsList = useMemo(
    () =>
      patternsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [patternsInput],
  );

  const activeImmutableList = useMemo(
    () =>
      immutableInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [immutableInput],
  );

  const hasClaimMismatch = useMemo(
    () => Boolean(report && report.claim_contradictions.length > 0),
    [report],
  );

  const groupedViolations = useMemo(() => {
    if (!report) {
      return {
        subsetItems: [] as { pattern: string; count: number }[],
        subsetIds: [] as string[],
        subsetTotal: 0,
        otherViolations: [] as VerificationReport['violations'],
      };
    }
    const subsetItems: { pattern: string; count: number }[] = [];
    const subsetIdSet = new Set<string>();
    const otherViolations: VerificationReport['violations'] = [];
    for (const v of report.violations) {
      if (v.rule === 'preserve_id_patterns') {
        const patMatch = v.message.match(/\/([^/]+)\//);
        const cntMatch = v.message.match(/lost\s+(\d+)/i);
        subsetItems.push({
          pattern: patMatch ? patMatch[1] : 'subset',
          count: cntMatch ? Number(cntMatch[1]) : v.affected_ids.length,
        });
        v.affected_ids.forEach((id) => subsetIdSet.add(id));
      } else {
        otherViolations.push(v);
      }
    }
    return {
      subsetItems,
      subsetIds: Array.from(subsetIdSet),
      subsetTotal: subsetItems.reduce((sum, item) => sum + item.count, 0),
      otherViolations,
    };
  }, [report]);

  const diffLines = useMemo(() => {
    if (!report || !report.unified_diff) return [];
    const lines = report.unified_diff.split('\n');
    let oldLine = 0;
    let newLine = 0;
    return lines.map((line, i) => {
      if (line.startsWith('+++') || line.startsWith('---')) {
        return { line, kind: 'meta' as const, pair: undefined, oldNum: '', newNum: '' };
      }
      if (line.startsWith('@@')) {
        const m = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
        if (m) {
          oldLine = Number(m[1]);
          newLine = Number(m[2]);
        }
        return { line, kind: 'hunk' as const, pair: undefined, oldNum: '', newNum: '' };
      }
      if (line.startsWith('-')) {
        const next = lines[i + 1];
        const num = oldLine > 0 ? String(oldLine++) : '';
        return {
          line,
          kind: 'del' as const,
          pair: next && next.startsWith('+') && !next.startsWith('+++') ? next : undefined,
          oldNum: num,
          newNum: '—',
        };
      }
      if (line.startsWith('+')) {
        const prev = lines[i - 1];
        const num = newLine > 0 ? String(newLine++) : '';
        return {
          line,
          kind: 'add' as const,
          pair: prev && prev.startsWith('-') && !prev.startsWith('---') ? prev : undefined,
          oldNum: '—',
          newNum: num,
        };
      }
      const oNum = oldLine > 0 ? String(oldLine++) : '';
      const nNum = newLine > 0 ? String(newLine++) : '';
      return { line, kind: 'ctx' as const, pair: undefined, oldNum: oNum, newNum: nNum };
    });
  }, [report]);

  const diffAddCount = useMemo(
    () => diffLines.filter((d) => d.kind === 'add').length,
    [diffLines],
  );
  const diffDelCount = useMemo(
    () => diffLines.filter((d) => d.kind === 'del').length,
    [diffLines],
  );

  const checkCardCount =
    groupedViolations.otherViolations.length + (groupedViolations.subsetItems.length > 0 ? 1 : 0);

  useLayoutEffect(() => {
    const container = tabsRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLButtonElement>(`[data-tab="${rightTab}"]`);
    if (!activeBtn) return;
    setTabIndicator({ left: activeBtn.offsetLeft, width: activeBtn.offsetWidth });
  }, [rightTab, checkCardCount, report]);

  const logoStatus = busy
    ? 'running'
    : execError || (report && !report.passed)
      ? 'blocked'
      : report?.passed
        ? 'pass'
        : 'idle';

  return (
    <div className="app-shell">
      {/* Mobile / Narrow Viewport Gate (< 1024px) */}
      <div className="mobile-gate" role="region" aria-label="Desktop only notice">
        <div className="mobile-gate-card">
          <div className="mobile-gate-brand">
            <DiffGateLogo size={26} status="idle" />
            <span>DiffGate</span>
          </div>
          <div className="mobile-gate-icon-well" aria-hidden="true">
            <Monitor size={24} weight="regular" />
          </div>
          <div className="mobile-gate-text">
            <h1>Desktop only</h1>
            <p>
              DiffGate runs a 3-pane diff and provenance gate built for desktop screens. Open this
              link on a laptop or desktop browser.
            </p>
          </div>
          <div className="mobile-gate-trust">
            <div className="mobile-gate-trust-row">
              <Lock size={14} weight="regular" style={{ color: 'var(--botanical)', flexShrink: 0 }} />
              <span>Raw data never leaves your tab</span>
            </div>
            <div className="mobile-gate-trust-row">
              <Check size={14} weight="regular" style={{ color: 'var(--botanical)', flexShrink: 0 }} />
              <span>Pyodide WASM · Zero LLM verdict</span>
            </div>
          </div>
          <button
            type="button"
            className="mobile-gate-btn"
            onClick={() => {
              void navigator.clipboard.writeText(window.location.href);
              setCopiedLink(true);
              setTimeout(() => setCopiedLink(false), 1800);
            }}
          >
            {copiedLink ? <Check size={15} weight="regular" /> : <Copy size={15} weight="regular" />}
            <span>{copiedLink ? 'Link copied' : 'Copy link for desktop'}</span>
          </button>
        </div>
        <span className="mobile-gate-note">Requires ≥ 1024px · CLI &amp; MCP available</span>
      </div>

      {/* Quiet Topbar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">
            <DiffGateLogo size={24} status={logoStatus} />
            <span>DiffGate</span>
          </div>
        </div>

        <div className="topbar-center">
          <span className="crumb-file">{datasetName}</span>
          {preview && (
            <>
              <span className="crumb-dot" aria-hidden="true">·</span>
              <span className={`hash-chip ${report?.passed ? 'pass' : ''}`} title="Read-only SHA-256 input lock">
                {report
                  ? `${preview.sha256.slice(0, 6)} → ${report.output_sha256.slice(0, 6)}`
                  : `Locked · ${preview.sha256.slice(0, 6)}`}
              </span>
            </>
          )}
        </div>

        <div className="topbar-right">
          <span className={`sandbox-indicator ${pyStatus}`}>
            <Lock size={14} weight="regular" />
            <span>
              {pyStatus === 'ready'
                ? 'Local sandbox'
                : pyStatus === 'error'
                  ? 'Sandbox error'
                  : 'Loading sandbox…'}
            </span>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowKeyModal(true)}
            title="Optional personal Gemini API key (stored only in browser sessionStorage)"
          >
            <Key size={14} weight="regular" />
            <span>{apiKey ? 'API key (BYOK)' : 'API key'}</span>
          </button>
          <div className="about-wrap" ref={aboutRef}>
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-icon-sq"
              onClick={() => setShowAbout((v) => !v)}
              aria-label="About DiffGate"
              aria-expanded={showAbout}
              title="About DiffGate"
            >
              <span aria-hidden="true">?</span>
            </button>
            {showAbout && (
              <div className="about-popover" role="dialog" aria-label="About DiffGate">
                <p className="about-title">Pre-commit check for datasets</p>
                <p className="about-lead">
                  Catches silent drops, duplicates, and label flips when AI agent scripts edit CSV, TSV, FASTA, or JSONL files.
                </p>
                <ol className="about-steps">
                  <li><code>transform.py</code> runs locally in your browser (0 raw rows leave this tab).</li>
                  <li>Pure Python evaluates your <strong>Gate checks</strong> after the script exits.</li>
                  <li>Export stays blocked if any check fails or contradicts the claimed summary.</li>
                </ol>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 3 Soft Rounded Panes (10px gutters) */}
      <main ref={workbenchRef} className={`workbench ${isResizing ? 'is-resizing' : ''}`}>
        {/* LEFT PANE: Recessed #fafafa Rail — Datasets, Inset Protections Card, Dropzone & Pinned SHA-256 */}
        <aside
          className="pane pane-left"
          aria-label="Datasets and protections"
          onDragOver={(e) => {
            e.preventDefault();
            if (!dragActive) setDragActive(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) {
              setDragActive(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleLocalUpload(file);
          }}
        >
          {dragActive && (
            <div className="dropzone-overlay" aria-live="polite">
              <UploadSimple size={24} weight="regular" />
              <strong>Drop dataset to lock</strong>
              <span>.csv · .tsv · .fasta · .jsonl</span>
            </div>
          )}
          <div className="pane-head">
            <h2 className="pane-title">Datasets</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!pyReady || busy}
              onClick={() => fileInputRef.current?.click()}
              title="Open local CSV, FASTA, or JSONL (never uploaded)"
            >
              <Plus size={14} weight="regular" />
              <span>Add</span>
            </button>
            <input
              ref={fileInputRef}
              id="dg-file-upload"
              name="dataset_file"
              type="file"
              accept=".csv,.tsv,.fa,.fasta,.faa,.jsonl,.ndjson,.txt"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleLocalUpload(file);
                e.currentTarget.value = '';
              }}
            />
          </div>

          <div className={contract ? 'pane-scroll' : 'pane-scroll is-flex-col'}>
            {uploadError && (
              <div className="state-card error" style={{ margin: '0 16px 12px', padding: '16px 14px' }}>
                <div className="state-icon-well error">
                  <FileX size={20} weight="regular" />
                </div>
                <p className="state-card-title">Could not read {uploadError.fileName}</p>
                <p className="state-card-desc">{uploadError.message}</p>
                <div className="state-card-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setUploadError(null)}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
            <div className="left-section" style={{ paddingTop: 0, paddingBottom: 14 }}>
              <div className="dataset-list">
                {DEMO_SCENARIOS.map((s) => {
                  const meta = SHORT_NAMES[s.id] ?? { title: s.label, fmt: 'DATA', unit: 'rows' };
                  const isActive = activeScenarioId === s.id;
                  const reportMatches = isActive && report?.dataset_name === s.fileName;
                  const previewMatches = isActive && preview?.name === s.fileName;
                  const rowText = reportMatches
                    ? `${meta.fmt} · ${report.row_count_before} → ${report.row_count_after}`
                    : previewMatches
                      ? `${meta.fmt} · ${preview.record_count} ${meta.unit}`
                      : `${meta.fmt} · ${s.id === 'proteingym' ? '16 rows' : s.id === 'fasta' ? '8 seqs' : '8 rows'}`;

                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`dataset-row ${isActive ? 'active' : ''}`}
                      aria-pressed={isActive}
                      disabled={!pyReady || busy}
                      onClick={() => void loadScenario(s)}
                    >
                      <div className="dataset-row-left">
                        {s.id === 'proteingym' ? (
                          <Table size={16} weight="regular" className="dataset-icon" aria-hidden="true" />
                        ) : s.id === 'fasta' ? (
                          <Dna size={16} weight="regular" className="dataset-icon" aria-hidden="true" />
                        ) : (
                          <BracketsCurly size={16} weight="regular" className="dataset-icon" aria-hidden="true" />
                        )}
                        <div className="dataset-info">
                          <span className="dataset-name">{meta.title}</span>
                          <span className="dataset-meta">{rowText}</span>
                        </div>
                      </div>
                      {reportMatches && !report.passed && report.row_delta < 0 && (
                        <span className="dataset-delta neg">{report.row_delta}</span>
                      )}
                      {reportMatches && report.passed && (
                        <span className="dataset-delta ok" aria-label="Passed">
                          <Check size={14} weight="regular" />
                        </span>
                      )}
                    </button>
                  );
                })}
                {localFile && (
                  <button
                    type="button"
                    disabled={!pyReady || busy}
                    className={`dataset-row ${activeScenarioId === 'local' ? 'active' : ''}`}
                    onClick={() => void selectLocalFile()}
                  >
                    <div className="dataset-row-left">
                      {localFile.format === 'fasta' ? (
                        <Dna size={16} weight="regular" className="dataset-icon" aria-hidden="true" />
                      ) : localFile.format === 'sft_jsonl' ? (
                        <BracketsCurly size={16} weight="regular" className="dataset-icon" aria-hidden="true" />
                      ) : (
                        <Table size={16} weight="regular" className="dataset-icon" aria-hidden="true" />
                      )}
                      <div className="dataset-info">
                        <span className="dataset-name" title={localFile.name}>
                          {localFile.name}
                        </span>
                        <span className="dataset-meta">
                          {localFile.name.toLowerCase().endsWith('.tsv')
                            ? 'TSV'
                            : localFile.format === 'sft_jsonl'
                              ? 'JSONL'
                              : localFile.format.toUpperCase()}{' '}
                          · {localFile.recordCount} {localFile.format === 'fasta' ? 'seqs' : 'rows'}
                        </span>
                      </div>
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Inset Protections Card (DS v2.4) */}
            {contract ? (
              <div className="protections-card">
                <div className="protections-card-head">
                  <div className="protections-head-stack">
                    <div className="protections-title-wrap">
                      <h2 className="pane-title">
                        {report?.passed && !editingContract && !contractDirty ? 'Checks passed' : 'Gate checks'}
                      </h2>
                      {!editingContract && !contractDirty && report && !report.passed && checkCardCount > 0 && (
                        <span className="protections-hit-count">
                          {checkCardCount} hit
                        </span>
                      )}
                    </div>
                    <span className="protections-sub">Post-run · blocks export</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setEditingContract((v) => !v)}
                  >
                    {editingContract ? (
                      <span>Done</span>
                    ) : (
                      <>
                        <PencilSimple size={14} weight="regular" />
                        <span>Edit</span>
                        <CaretDown size={12} weight="regular" />
                      </>
                    )}
                  </button>
                </div>

                {editingContract ? (
                  <div className="protections-body">
                    <p className="edit-contract-note">
                      Click Apply &amp; verify to re-run deterministic checks against the locked input.
                    </p>
                    <div className="rule-list">
                      <label className="rule-check" htmlFor="dg-edit-preserve-ids">
                        <input
                          id="dg-edit-preserve-ids"
                          name="preserve_all_ids"
                          type="checkbox"
                          checked={contract.preserve_all_ids}
                          onChange={(e) => {
                            setContract({ ...contract, preserve_all_ids: e.target.checked });
                            setContractDirty(true);
                          }}
                        />
                        <span>Keep all IDs</span>
                      </label>
                      <label className="rule-check" htmlFor="dg-edit-no-dupes">
                        <input
                          id="dg-edit-no-dupes"
                          name="no_duplicate_ids"
                          type="checkbox"
                          checked={contract.no_duplicate_ids}
                          onChange={(e) => {
                            setContract({ ...contract, no_duplicate_ids: e.target.checked });
                            setContractDirty(true);
                          }}
                        />
                        <span>No duplicate IDs</span>
                      </label>
                      <label className="rule-check" htmlFor="dg-edit-seq-len">
                        <input
                          id="dg-edit-seq-len"
                          name="preserve_sequence_lengths"
                          type="checkbox"
                          checked={contract.preserve_sequence_lengths}
                          onChange={(e) => {
                            setContract({ ...contract, preserve_sequence_lengths: e.target.checked });
                            setContractDirty(true);
                          }}
                        />
                        <span>Keep seq lengths</span>
                      </label>
                      <label className="rule-check" htmlFor="dg-edit-claim">
                        <input
                          id="dg-edit-claim"
                          name="block_on_claim_mismatch"
                          type="checkbox"
                          checked={contract.block_on_claim_mismatch}
                          onChange={(e) => {
                            setContract({ ...contract, block_on_claim_mismatch: e.target.checked });
                            setContractDirty(true);
                          }}
                        />
                        <span>Block claim mismatch</span>
                      </label>
                    </div>

                    <div className="field-group">
                      <label className="field-label" htmlFor="dg-patterns-input">
                        Protected subsets (comma-sep regex)
                      </label>
                      <textarea
                        id="dg-patterns-input"
                        className="textarea mono"
                        rows={2}
                        value={patternsInput}
                        onChange={(e) => {
                          setPatternsInput(e.target.value);
                          setContractDirty(true);
                        }}
                        placeholder="None active (e.g. SARS, HIV, IAV)"
                      />
                    </div>

                    <div className="field-group">
                      <label className="field-label" htmlFor="dg-immutable-cols">
                        Locked columns
                      </label>
                      <textarea
                        id="dg-immutable-cols"
                        className="textarea mono"
                        rows={2}
                        value={immutableInput}
                        onChange={(e) => {
                          setImmutableInput(e.target.value);
                          setContractDirty(true);
                        }}
                        placeholder="None active (e.g. DMS_score_bin)"
                      />
                    </div>
                  </div>
                ) : report?.passed && !contractDirty ? (
                  <div className="passed-list">
                    <div className="passed-item">
                      <Check size={14} weight="regular" className="passed-icon" />
                      <span>All record IDs intact</span>
                    </div>
                    <div className="passed-item">
                      <Check size={14} weight="regular" className="passed-icon" />
                      <span>No duplicate IDs</span>
                    </div>
                    <div className="passed-item">
                      <Check size={14} weight="regular" className="passed-icon" />
                      <span>Locked columns unchanged</span>
                    </div>
                    <div className="passed-item">
                      <Check size={14} weight="regular" className="passed-icon" />
                      <span>Claim matches diff</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="protections-body">
                      <div className="rule-list">
                        <label className="rule-check" htmlFor="dg-rule-preserve-ids">
                          <input
                            id="dg-rule-preserve-ids"
                            name="preserve_all_ids"
                            type="checkbox"
                            checked={contract.preserve_all_ids}
                            onChange={(e) => {
                              setContract({ ...contract, preserve_all_ids: e.target.checked });
                              setContractDirty(true);
                            }}
                          />
                          <span>Keep all IDs</span>
                        </label>
                        <label className="rule-check" htmlFor="dg-rule-no-dupes">
                          <input
                            id="dg-rule-no-dupes"
                            name="no_duplicate_ids"
                            type="checkbox"
                            checked={contract.no_duplicate_ids}
                            onChange={(e) => {
                              setContract({ ...contract, no_duplicate_ids: e.target.checked });
                              setContractDirty(true);
                            }}
                          />
                          <span>No duplicate IDs</span>
                        </label>
                        <label className="rule-check" htmlFor="dg-rule-seq-len">
                          <input
                            id="dg-rule-seq-len"
                            name="preserve_sequence_lengths"
                            type="checkbox"
                            checked={contract.preserve_sequence_lengths}
                            onChange={(e) => {
                              setContract({ ...contract, preserve_sequence_lengths: e.target.checked });
                              setContractDirty(true);
                            }}
                          />
                          <span>Keep seq lengths</span>
                        </label>
                        <label className="rule-check" htmlFor="dg-rule-claim">
                          <input
                            id="dg-rule-claim"
                            name="block_on_claim_mismatch"
                            type="checkbox"
                            checked={contract.block_on_claim_mismatch}
                            onChange={(e) => {
                              setContract({ ...contract, block_on_claim_mismatch: e.target.checked });
                              setContractDirty(true);
                            }}
                          />
                          <span>Block claim mismatch</span>
                        </label>
                      </div>

                      <div className="inline-spec">
                        <div className="spec-label-row">
                          <span className="spec-label">Protected subsets</span>
                          <span className="spec-count">{activePatternsList.length}</span>
                        </div>
                        <div className="spec-values">
                          {activePatternsList.length === 0 ? (
                            <span className="spec-empty">None active</span>
                          ) : (
                            activePatternsList.map((pat) => {
                              const hit = violatedPatterns.has(pat.toUpperCase());
                              return (
                                <span
                                  key={pat}
                                  className={hit ? 'spec-token-hit' : 'spec-token-plain'}
                                >
                                  {pat}
                                </span>
                              );
                            })
                          )}
                        </div>
                      </div>

                      <div className="inline-spec">
                        <div className="spec-label-row">
                          <span className="spec-label">Locked columns</span>
                          <span className="spec-count">{activeImmutableList.length}</span>
                        </div>
                        <div className="spec-values">
                          {activeImmutableList.length === 0 ? (
                            <span className="spec-empty">None active</span>
                          ) : (
                            activeImmutableList.map((col) => {
                              const hit = violatedColumns.has(col);
                              return (
                                <span
                                  key={col}
                                  className={hit ? 'spec-token-hit' : 'spec-token-plain'}
                                >
                                  {col}
                                </span>
                              );
                            })
                          )}
                        </div>
                      </div>

                      <div className="contract-export-row">
                        <button
                          type="button"
                          className="contract-export-btn"
                          title="Download active invariant contract as gate.json"
                          onClick={() => {
                            const merged = buildMergedContract();
                            if (!merged) return;
                            downloadFile('gate.json', JSON.stringify(merged, null, 2), 'application/json');
                          }}
                        >
                          <DownloadSimple size={12} weight="regular" />
                          <span>Export gate.json</span>
                        </button>
                        <button
                          type="button"
                          className="contract-export-btn copy-cli-lock-width"
                          title="Copy local diffgate CLI command using this contract"
                          onClick={() => {
                            const cmd = `diffgate run --data "${datasetName}" --script transform.py --contract gate.json --out "verified_${datasetName}" --export-crate ro-crate-metadata.json`;
                            void navigator.clipboard.writeText(cmd);
                            setCopiedCli(true);
                            setTimeout(() => setCopiedCli(false), 1600);
                          }}
                        >
                          {copiedCli ? <Check size={12} weight="regular" /> : <Terminal size={12} weight="regular" />}
                          <span>{copiedCli ? 'Copied' : 'Copy CLI'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="protections-card is-skeleton" aria-hidden="true">
                <div className="protections-card-head">
                  <div className="skeleton-bar" style={{ width: '44%', height: 14 }} />
                  <div className="skeleton-bar" style={{ width: '24%', height: 14 }} />
                </div>
                <div className="protections-skeleton-body">
                  <div className="protections-skeleton-rules">
                    <div className="protections-skeleton-row">
                      <div className="skeleton-square" />
                      <div className="skeleton-bar" style={{ width: '58%' }} />
                    </div>
                    <div className="protections-skeleton-row">
                      <div className="skeleton-square" />
                      <div className="skeleton-bar" style={{ width: '68%' }} />
                    </div>
                    <div className="protections-skeleton-row">
                      <div className="skeleton-square" />
                      <div className="skeleton-bar" style={{ width: '62%' }} />
                    </div>
                    <div className="protections-skeleton-row">
                      <div className="skeleton-square" />
                      <div className="skeleton-bar" style={{ width: '74%' }} />
                    </div>
                  </div>
                  <div className="protections-skeleton-group">
                    <div className="skeleton-bar" style={{ width: '56%', height: 10 }} />
                    <div className="protections-skeleton-pills">
                      <div className="skeleton-pill" style={{ width: 42 }} />
                      <div className="skeleton-pill" style={{ width: 34 }} />
                      <div className="skeleton-pill" style={{ width: 38 }} />
                      <div className="skeleton-pill" style={{ width: 36 }} />
                      <div className="skeleton-pill" style={{ width: 40 }} />
                    </div>
                  </div>
                  <div className="protections-skeleton-group">
                    <div className="skeleton-bar" style={{ width: '48%', height: 10 }} />
                    <div className="protections-skeleton-pills">
                      <div className="skeleton-pill" style={{ width: 54 }} />
                      <div className="skeleton-pill" style={{ width: 64 }} />
                      <div className="skeleton-pill" style={{ width: 88 }} />
                    </div>
                  </div>
                  <div className="protections-skeleton-footer">
                    <div className="skeleton-bar" style={{ flex: 1, height: 28, borderRadius: 6 }} />
                    <div className="skeleton-bar" style={{ flex: 1, height: 28, borderRadius: 6 }} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky edit / dirty bar (always visible above Input SHA-256 footer) */}
          {editingContract && contract ? (
            <div className="protections-dirty-bar">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  if (!preview) return;
                  setContract(preview.default_contract);
                  setPatternsInput((preview.default_contract.preserve_id_patterns || []).join(', '));
                  setImmutableInput((preview.default_contract.immutable_columns || []).join(', '));
                  setContractDirty(true);
                }}
              >
                Reset
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!pyReady || busy}
                onClick={() => {
                  setEditingContract(false);
                  void runSandbox();
                }}
              >
                Apply &amp; verify
              </button>
            </div>
          ) : contractDirty ? (
            <div className="protections-dirty-bar">
              <span>Rules changed</span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!pyReady || busy}
                onClick={() => void runSandbox()}
              >
                Verify
              </button>
            </div>
          ) : null}

          {/* Bottom-pinned joined Input SHA-256 chip (DS v2.4) */}
          {preview ? (
            <div className="sha-footer">
              <div className="sha-joined-chip">
                <div className="sha-chip-main">
                  <Lock size={13} weight="regular" style={{ color: 'var(--botanical)', flexShrink: 0 }} />
                  <span className="sha-chip-label">SHA</span>
                  <span className="sha-footer-hash" title={`Input SHA-256: ${preview.sha256}`}>
                    {preview.sha256.slice(0, 12)}…
                  </span>
                </div>
                <button
                  type="button"
                  className="sha-copy-btn"
                  title="Copy full SHA-256"
                  aria-label="Copy input SHA-256 hash"
                  onClick={() => {
                    void navigator.clipboard.writeText(preview.sha256);
                    setCopiedSha(true);
                    setTimeout(() => setCopiedSha(false), 1600);
                  }}
                >
                  {copiedSha ? <Check size={14} weight="regular" /> : <Copy size={14} weight="regular" />}
                </button>
              </div>
            </div>
          ) : (
            <div className="sha-footer" aria-hidden="true">
              <div className="sha-joined-chip is-skeleton">
                <div className="sha-chip-main">
                  <div className="skeleton-square" style={{ borderRadius: 999 }} />
                  <div className="skeleton-bar" style={{ width: '58%' }} />
                </div>
                <div className="sha-copy-btn">
                  <div className="skeleton-square" />
                </div>
              </div>
            </div>
          )}
        </aside>

        <div className="pane-spacer" aria-hidden="true" />

        {/* CENTER PANE: transform.py + Prompt + Claimed Summary + Console */}
        <section className="pane pane-center" aria-label="Transform script editor">
          <div className="pane-head pane-center-head">
            <div className="pane-title">
              <FileCode size={16} weight="regular" />
              <span className="mono" style={{ fontSize: 14, fontWeight: 600 }}>
                transform.py
              </span>
              {busyMode === 'repair' && <span className="pane-meta">repairing…</span>}
            </div>

            <div className="center-toolbar-actions">
              {previousPatch && (
                <button
                  type="button"
                  className="btn-revert-patch"
                  disabled={busy}
                  title="Restore transform.py before the last Gemini patch and re-run checks"
                  onClick={() => {
                    const prev = previousPatch;
                    setPreviousPatch(null);
                    setRepairedBy(null);
                    setScript(prev.script);
                    setClaimedSummary(prev.claimedSummary);
                    setConsoleLog('[control] Reverted to pre-patch transform.py; re-running checks…');
                    void runSandbox({
                      overrideScript: prev.script,
                      overrideClaim: prev.claimedSummary,
                    });
                  }}
                >
                  <ArrowCounterClockwise size={12} weight="regular" />
                  <span>Revert patch</span>
                </button>
              )}
              <button
                type="button"
                className={`icon-btn-bordered ${wrapCode ? 'is-active' : ''}`}
                title={wrapCode ? 'Disable line wrap' : 'Wrap long lines'}
                aria-label="Toggle code line wrap"
                aria-pressed={wrapCode}
                onClick={() => setWrapCode((v) => !v)}
              >
                <TextAlignLeft size={14} weight="regular" />
              </button>
              <button
                type="button"
                className="icon-btn-bordered"
                title="Copy transform.py"
                aria-label="Copy transform.py"
                onClick={() => {
                  void navigator.clipboard.writeText(script);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1600);
                }}
              >
                {copiedCode ? <Check size={14} weight="regular" /> : <Copy size={14} weight="regular" />}
              </button>
              {activeScenario && (
                <div className="select-wrap">
                  <select
                    id="dg-demo-preset"
                    name="demo_preset"
                    aria-label="Demo script preset"
                    className="select"
                    value={demoPreset}
                    disabled={!pyReady || busy}
                    onChange={(e) => handlePresetChange(e.target.value as DemoPreset)}
                  >
                    <option value="rogue">Demo: Rogue</option>
                    <option value="clean">Demo: Clean</option>
                    {demoPreset === 'custom' && <option value="custom">Custom</option>}
                  </select>
                  <CaretDown size={14} weight="regular" className="select-caret" aria-hidden="true" />
                </div>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!pyReady || busy}
                aria-keyshortcuts="Meta+Enter Control+Enter"
                title="Run transform in sandbox (⌘↵ / Ctrl+↵)"
                onClick={() => void runSandbox()}
              >
                {busyMode === 'run' ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    <span>Running…</span>
                  </>
                ) : (
                  <>
                    <Play size={14} weight="regular" />
                    <span>Run</span>
                    <kbd className="kbd-hint" aria-hidden="true">⌘↵</kbd>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="instruction-box">
            <textarea
              id="dg-instruction"
              name="instruction"
              className="instruction-input"
              aria-label="Transformation instruction"
              rows={2}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Describe the scientific dataset transformation…"
            />
            <div className="instruction-footer">
              <button
                type="button"
                className="btn btn-ai btn-sm"
                disabled={!pyReady || busy}
                onClick={() => void handleGenerateGemini()}
              >
                {busyMode === 'generate' ? (
                  <>
                    <span className="spinner dark" aria-hidden="true" />
                    <span>Generating…</span>
                  </>
                ) : (
                  <>
                    <GeminiLogo size={14} />
                    <span>{report ? 'Regenerate script with Gemini' : 'Generate script with Gemini'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {busyMode === 'generate' || busyMode === 'repair' ? (
            <div className="center-loading" role="status" aria-live="polite">
              <span className="loading-pill">
                <span className="spinner dark" aria-hidden="true" />
                <span>{busyMode === 'repair' ? 'Repairing script with Gemini' : 'Generating script with Gemini'}</span>
              </span>
              <h2>Drafting patch with Gemini…</h2>
              <p>
                DiffGate will re-run all checks automatically before unlocking export.
              </p>
              <div className="progress-track" aria-hidden="true">
                <div className="progress-bar" />
              </div>
            </div>
          ) : (
            <div className={`editor-shell ${wrapCode ? 'wrap' : ''} ${!pyReady ? 'is-booting' : ''}`}>
              <div className="editor-code-wrap">
                <pre className="editor-highlight" aria-hidden="true">
                  {scriptLines.map((line, i) => (
                    <span
                      key={i}
                      className={`code-line ${!report?.passed && report && isSuspiciousCodeLine(line) ? 'flagged' : ''}`}
                    >
                      {highlightPythonLine(line, i)}
                    </span>
                  ))}
                </pre>
                <textarea
                  id="dg-script-editor"
                  name="transform_py"
                  className="editor-textarea"
                  aria-label="transform.py sandboxed Python editor"
                  value={script}
                  onChange={(e) => {
                    setScript(e.target.value);
                    if (demoPreset !== 'custom') setDemoPreset('custom');
                  }}
                  spellCheck={false}
                />
              </div>
            </div>
          )}

          <div className="claim-band">
            <div className="claim-head">
              <label className="claim-title" htmlFor="dg-claimed-summary">
                Claimed summary
              </label>
              {report && (
                <span className={`claim-status ${hasClaimMismatch ? 'bad' : 'ok'}`}>
                  {hasClaimMismatch ? 'contradicts diff' : 'matches diff'}
                </span>
              )}
            </div>
            <textarea
              id="dg-claimed-summary"
              name="claimed_summary"
              className={`claim-input ${hasClaimMismatch ? 'struck' : ''}`}
              rows={1}
              value={claimedSummary}
              onChange={(e) => setClaimedSummary(e.target.value)}
              placeholder="e.g. All assays preserved with zero rows dropped."
            />
          </div>

          {showConsole && (
            <pre className="console-drawer" role="status" aria-live="polite">
              {consoleLog}
            </pre>
          )}

          <div className={`console-footer ${execError ? 'err' : report?.passed ? 'ok' : ''}`}>
            <span>
              {execError
                ? `Execution stopped${lastElapsedMs !== null ? ` after ${lastElapsedMs}ms` : ''} · input untouched`
                : report
                  ? report.passed
                    ? `Passed in ${lastElapsedMs ?? 0}ms · 0 blocking · ${report.warning_count} warnings`
                    : decision === 'force_approved'
                      ? `Executed in ${lastElapsedMs ?? 0}ms · exit 0 · output overridden`
                      : `Executed in ${lastElapsedMs ?? 0}ms · exit 0 · output blocked`
                  : pyReady
                    ? `Pyodide ready${preview ? ` · ${preview.record_count} ${preview.format === 'fasta' ? 'seqs' : 'rows'} locked` : ''}`
                    : 'Loading Pyodide WASM…'}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowConsole((v) => !v)}
            >
              {showConsole ? 'Hide console' : 'Console'}
            </button>
          </div>
        </section>

        <div
          className="pane-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize editor and verification panes"
          title="Drag to resize · Double-click to reset"
          tabIndex={0}
          onPointerDown={handleResizerPointerDown}
          onDoubleClick={handleResizerDoubleClick}
        />

        {/* RIGHT PANE: Verdict, Checks / Diff / RO-Crate & Sticky Footer */}
        <section className="pane pane-right" aria-label="Verification results">
          {execError ? (
            <>
              <div className="review-head">
                <div className="verdict-row">
                  <span className="status-pill blocked">
                    <XCircle size={14} weight="regular" />
                    <span>Execution error</span>
                  </span>
                  <span className="verdict-counts muted">input untouched</span>
                </div>
                <h1 className="verdict-headline">transform.py stopped before writing output.</h1>
              </div>
              <div className="pane-scroll">
                <div className="exec-error-body">
                  <pre className="traceback-box">{execError}</pre>
                  <div className="footer-left">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => void handleFixTracebackGemini()}
                    >
                      <GeminiLogo size={14} />
                      <span>Fix traceback with Gemini</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setExecError(null)}
                    >
                      Edit manually
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : !report ? (
            pyStatus === 'loading' ? (
              <>
                <div className="idle-head">
                  <div className="idle-head-left">
                    <span className="pane-title">Verification</span>
                    <span className="pane-meta">Booting…</span>
                  </div>
                </div>
                <div className="idle-well-wrap">
                  <div className="idle-well">
                    <span className="loading-pill">
                      <span className="spinner dark" aria-hidden="true" />
                      <span>Loading Pyodide sandbox (~2–4s)</span>
                    </span>
                    <div className="skeleton-stack" aria-hidden="true">
                      <div className="skeleton-bar title" />
                      <div className="skeleton-bar" />
                      <div className="skeleton-bar short" />
                    </div>
                  </div>
                </div>
                <div className="review-footer idle">
                  <span>Local WASM · raw bytes stay in browser memory.</span>
                </div>
              </>
            ) : (
              <>
                <div className="idle-head">
                  <div className="idle-head-left">
                    <span className="pane-title">Verification</span>
                    <span className="pane-meta">Waiting to run</span>
                  </div>
                </div>
                <div className="idle-well-wrap">
                  <div className="idle-well">
                    <div className="state-icon-well">
                      <Play size={18} weight="regular" />
                    </div>
                    <h2>Run to verify changes</h2>
                    <p>
                      Executes <code>transform.py</code> in Pyodide and checks IDs, lengths, locked
                      columns, and claimed summary before unlocking export.
                    </p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={!pyReady || busy}
                      onClick={() => void runSandbox()}
                    >
                      Run verification
                    </button>
                  </div>
                </div>
                <div className="review-footer idle">
                  <span>Output stays locked until checks pass or an override is signed.</span>
                </div>
              </>
            )
          ) : (
            <>
              <div className={`review-head ${report.passed ? 'pass' : 'blocked'}`}>
                <div className="verdict-row">
                  <span className={`status-pill ${report.passed ? 'pass' : 'blocked'}`}>
                    {report.passed ? (
                      <>
                        <Check size={14} weight="regular" />
                        <span>Verified</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={14} weight="regular" />
                        <span>Blocked</span>
                      </>
                    )}
                  </span>
                  <div className="verdict-count-chips">
                    {!report.passed && (
                      <span className="vchip-block">✕ {checkCardCount} blocked</span>
                    )}
                    <span className="vchip-pass">
                      ✓ {report.passed ? report.row_count_after : report.duplicate_ids_after.length === 0 ? 1 : 0} passed
                    </span>
                  </div>
                </div>
                <h1 className="verdict-headline">{formatHeadline(report)}</h1>
                <span className="verdict-meta-sub">
                  {!report.passed && demoPreset === 'rogue'
                    ? `Demo ran · exit 0 · ${report.row_delta >= 0 ? `+${report.row_delta}` : report.row_delta} ${report.dataset_format === 'fasta' ? 'seqs' : 'rows'} (${report.row_count_before} → ${report.row_count_after})`
                    : `${datasetName} · ${report.row_delta >= 0 ? `+${report.row_delta}` : report.row_delta} ${report.dataset_format === 'fasta' ? 'seqs' : 'rows'} · ${report.row_count_before} → ${report.row_count_after}`}
                  {!report.passed && report.blocking_count !== checkCardCount
                    ? ` · ${report.blocking_count} raw hits`
                    : ''}
                </span>
                <span className="verdict-provenance">
                  Zero LLM · {report.input_sha256.slice(0, 6)}
                  {repairedBy ? ` · repaired by ${repairedBy}` : ''}
                </span>
              </div>

              <div className="tabs-row">
                <div ref={tabsRef} className="tabs" role="tablist" aria-label="Verification views">
                  {tabIndicator.width > 0 && (
                    <span
                      className="tab-indicator"
                      aria-hidden="true"
                      style={{
                        width: `${tabIndicator.width}px`,
                        transform: `translateX(${tabIndicator.left}px)`,
                      }}
                    />
                  )}
                  <button
                    type="button"
                    role="tab"
                    data-tab="checks"
                    aria-selected={rightTab === 'checks'}
                    className={`tab-btn ${rightTab === 'checks' ? 'active' : ''}`}
                    onClick={() => setRightTab('checks')}
                  >
                    Checks ({checkCardCount})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    data-tab="diff"
                    aria-selected={rightTab === 'diff'}
                    className={`tab-btn ${rightTab === 'diff' ? 'active' : ''}`}
                    onClick={() => setRightTab('diff')}
                  >
                    Diff
                  </button>
                  <button
                    type="button"
                    role="tab"
                    data-tab="crate"
                    aria-selected={rightTab === 'crate'}
                    className={`tab-btn ${rightTab === 'crate' ? 'active' : ''}`}
                    onClick={() => setRightTab('crate')}
                  >
                    RO-Crate
                  </button>
                </div>

                {!report.passed && (
                  <button
                    type="button"
                    className="btn btn-ai btn-sm"
                    disabled={busy}
                    title="Explain with Gemini (read-only) — verdict stays deterministic"
                    onClick={() => void handleAuditGemini()}
                  >
                    {busyMode === 'explain' ? (
                      <>
                        <span className="spinner dark" aria-hidden="true" />
                        <span>Explaining…</span>
                      </>
                    ) : (
                      <>
                        <GeminiLogo size={13} />
                        <span>Explain</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {rightTab === 'checks' ? (
                <div className="pane-scroll-wrap">
                <div className="pane-scroll">
                  <div className="checks-body">
                    {geminiError && (
                      <div className="state-card error" style={{ margin: '0 0 12px' }}>
                        <div className="state-icon-well error">
                          <WarningCircle size={20} weight="regular" />
                        </div>
                        <p className="state-card-title">
                          {geminiError.message.includes('429') ? 'Rate limit reached' : 'Gemini request failed'}
                        </p>
                        <p className="state-card-desc">
                          Your script was preserved. {geminiError.message}
                        </p>
                        <div className="state-card-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => {
                              const act = geminiError.action;
                              setGeminiError(null);
                              if (act === 'generate') void handleGenerateGemini();
                              else if (act === 'repair') void handleRepairGemini();
                              else if (act === 'explain') void handleAuditGemini();
                              else void handleFixTracebackGemini();
                            }}
                          >
                            Retry
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setShowKeyModal(true)}
                          >
                            API key
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setGeminiError(null)}
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    )}

                    {aiAudit && (
                      <div className="explain-card">
                        <div className="explain-head">
                          <span className="explain-tag">
                            <GeminiLogo size={14} />
                            <span>Gemini explanation · read-only</span>
                          </span>
                          <span className="pane-meta">verdict unchanged</span>
                        </div>
                        <p className="explain-headline">{aiAudit.headline}</p>
                        <ul className="explain-list">
                          {aiAudit.findings.map((f, i) => (
                            <li key={i}>{renderInlineCode(f)}</li>
                          ))}
                        </ul>
                        <span className="check-detail">
                          Recommended: {renderInlineCode(aiAudit.recommended_action)}
                        </span>
                        <div className="explain-payload-bar">
                          <button
                            type="button"
                            className="explain-payload-toggle"
                            aria-expanded={showExplainPayload}
                            onClick={() => setShowExplainPayload((v) => !v)}
                          >
                            <Eye size={13} weight="regular" />
                            <span>{showExplainPayload ? 'Hide payload sent to Gemini' : 'View payload sent to Gemini'}</span>
                          </button>
                          <span className="pane-meta">schema + diff only · 0 raw rows</span>
                        </div>
                        {showExplainPayload && (
                          <pre className="explain-payload-pre">
                            {JSON.stringify(
                              {
                                instruction,
                                claimed_summary: claimedSummary,
                                dataset: datasetName,
                                rows_before: report.row_count_before,
                                rows_after: report.row_count_after,
                                blocking_violations: report.violations.map((v) => ({
                                  rule: v.rule,
                                  message: v.message,
                                })),
                                raw_dataset_bytes_sent: 0,
                              },
                              null,
                              2,
                            )}
                          </pre>
                        )}
                      </div>
                    )}

                    {report.passed && report.violations.length === 0 ? (
                      <div className="state-card pass" style={{ margin: '0 0 12px' }}>
                        <div className="state-icon-well pass">
                          <Check size={20} weight="regular" />
                        </div>
                        <p className="state-card-title">0 violations found</p>
                        <p className="state-card-desc">
                          All {report.row_count_after} IDs, sequence lengths, and locked labels stayed intact.
                        </p>
                      </div>
                    ) : (
                      report.duplicate_ids_after.length === 0 && (
                        <div className="check-row is-pass">
                          <span className="check-badge pass" aria-hidden="true">
                            <Check size={14} weight="regular" />
                          </span>
                          <div className="check-content">
                            <span className="check-title muted">
                              Schema intact; no duplicate IDs introduced
                            </span>
                          </div>
                        </div>
                      )
                    )}

                    {groupedViolations.subsetItems.length > 0 && (
                      <div className="check-row is-block">
                        <span className="check-badge block" aria-hidden="true">
                          <X size={14} weight="regular" />
                        </span>
                        <div className="check-content">
                          <div className="check-title-row">
                            <span className="check-title">
                              {groupedViolations.subsetItems.length} protected subset
                              {groupedViolations.subsetItems.length === 1 ? '' : 's'} lost{' '}
                              {groupedViolations.subsetTotal} record
                              {groupedViolations.subsetTotal === 1 ? '' : 's'}
                            </span>
                            <span className="check-row-delta">-{groupedViolations.subsetTotal} rows</span>
                          </div>
                          <div className="subset-chip-row">
                            {groupedViolations.subsetItems.map((item) => (
                              <span key={item.pattern} className="subset-chip">
                                {item.pattern} -{item.count}
                              </span>
                            ))}
                          </div>
                          {groupedViolations.subsetIds.length > 0 && (
                            <span className="check-detail">
                              {groupedViolations.subsetIds.join(' · ')}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {groupedViolations.otherViolations.map((v, i) => {
                      const idsCoveredBySubsets =
                        v.rule === 'preserve_all_ids' &&
                        groupedViolations.subsetIds.length > 0 &&
                        v.affected_ids.every((id) => groupedViolations.subsetIds.includes(id));
                      return (
                        <div key={i} className={`check-row ${v.severity === 'warn' ? 'is-warn' : 'is-block'}`}>
                          <span
                            className={`check-badge ${v.severity === 'warn' ? 'warn' : 'block'}`}
                            aria-hidden="true"
                          >
                            {v.severity === 'warn' ? (
                              <Warning size={14} weight="regular" />
                            ) : (
                              <X size={14} weight="regular" />
                            )}
                          </span>
                          <div className="check-content">
                            <span className="check-title">{formatViolationTitle(v.rule)}</span>
                            <span className="check-prose">
                              {idsCoveredBySubsets
                                ? `${v.message} (same IDs listed above)`
                                : v.message}
                            </span>
                            {!idsCoveredBySubsets && v.affected_ids.length > 0 && (
                              <span className="check-detail">{v.affected_ids.join(' · ')}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {report.mutated_cells.length > 0 && (
                      <div className="mutations-wrap">
                        <span className="spec-label">
                          Cell-level mutations ({report.mutated_cell_count} total, showing first{' '}
                          {Math.min(12, report.mutated_cells.length)})
                        </span>
                        <table className="mutations-table">
                          <thead>
                            <tr>
                              <th>ID</th>
                              <th>Column</th>
                              <th>Before</th>
                              <th>After</th>
                            </tr>
                          </thead>
                          <tbody>
                            {report.mutated_cells.slice(0, 12).map((c, idx) => (
                              <tr key={idx}>
                                <td>{c.id}</td>
                                <td>{c.column}</td>
                                <td className="val-before">{c.before}</td>
                                <td className="val-after">{c.after}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
                <div className="scroll-fade-bottom" aria-hidden="true" />
                </div>
              ) : rightTab === 'diff' ? (
                <div className="pane-scroll">
                  <div className={`diff-body ${wrapDiff ? 'wrap' : ''}`}>
                    {diffLines.length === 0 ? (
                      <div className="state-card" style={{ margin: 0 }}>
                        <div className="state-icon-well">
                          <Equals size={20} weight="regular" />
                        </div>
                        <p className="state-card-title">No byte differences</p>
                        <p className="state-card-desc">
                          Input SHA-256 matches output SHA-256 byte-for-byte.
                        </p>
                      </div>
                    ) : (
                      <div className="diff-card">
                        <div className="diff-card-head">
                          <div className="diff-card-head-left">
                            <span className="diff-filename">{datasetName}</span>
                            <span className="diff-stat-add">+{diffAddCount}</span>
                            <span className="diff-stat-del">-{diffDelCount}</span>
                          </div>
                          <div className="diff-card-controls">
                            {report.removed_ids.length > 0 && (
                              <button
                                type="button"
                                className={`diff-mini-btn ${diffDroppedOnly ? 'is-active' : ''}`}
                                aria-pressed={diffDroppedOnly}
                                onClick={() => setDiffDroppedOnly((v) => !v)}
                              >
                                Dropped ({report.removed_ids.length})
                              </button>
                            )}
                            <button
                              type="button"
                              className={`diff-mini-btn ${wrapDiff ? 'is-active' : ''}`}
                              aria-pressed={wrapDiff}
                              onClick={() => setWrapDiff((w) => !w)}
                            >
                              Wrap
                            </button>
                          </div>
                        </div>
                        <div className="diff-lines-scroll">
                          {(diffDroppedOnly && report.removed_ids.length > 0
                            ? diffLines.filter(
                                (item) =>
                                  item.kind === 'del' &&
                                  report.removed_ids.some((id) =>
                                    id.split('::').every((part) => item.line.includes(part)),
                                  ),
                              )
                            : diffLines
                          ).map((item, idx) =>
                            item.kind === 'meta' ? null : item.kind === 'hunk' ? (
                              <div key={idx} className="diff-line hunk">
                                <span className="diff-line-text">{item.line}</span>
                              </div>
                            ) : (
                              <div key={idx} className={`diff-line ${item.kind}`}>
                                <span className="diff-gutter-num">{item.oldNum}</span>
                                <span className="diff-gutter-num">{item.newNum}</span>
                                <span className="diff-line-text">
                                  {item.kind === 'del' || item.kind === 'add'
                                    ? renderInlineDiffLine(item.line, item.pair, item.kind)
                                    : item.line || ' '}
                                </span>
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="pane-scroll">
                  <div className="crate-card">
                    <div className="crate-toolbar">
                      <div className="crate-toolbar-left">
                        <FileText size={14} weight="regular" style={{ color: 'var(--ink-secondary)', flexShrink: 0 }} />
                        <span className="crate-filename" title="ro-crate-metadata.json">
                          ro-crate-metadata.json
                        </span>
                        <span className="crate-meta">
                          {rocrate ? Object.keys(rocrate).length : 0} keys
                        </span>
                      </div>
                      <div className="diff-card-controls">
                        <div className="crate-seg" role="group" aria-label="JSON view format">
                          <button
                            type="button"
                            className={`crate-seg-btn ${crateView === 'formatted' ? 'active' : ''}`}
                            onClick={() => setCrateView('formatted')}
                          >
                            Formatted
                          </button>
                          <button
                            type="button"
                            className={`crate-seg-btn ${crateView === 'raw' ? 'active' : ''}`}
                            onClick={() => setCrateView('raw')}
                          >
                            Raw
                          </button>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm copy-lock-width"
                          onClick={() => {
                            if (!rocrate) return;
                            const text =
                              crateView === 'formatted'
                                ? JSON.stringify(rocrate, null, 2)
                                : JSON.stringify(rocrate);
                            void navigator.clipboard.writeText(text);
                            setCopiedCrate(true);
                            setConsoleLog((prev) => `${prev}\n[export] Copied RO-Crate JSON-LD to clipboard.`);
                            setTimeout(() => setCopiedCrate(false), 1800);
                          }}
                        >
                          {copiedCrate ? (
                            <span className="crate-copied-label">Copied ✓</span>
                          ) : (
                            <>
                              <Copy size={14} weight="regular" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <pre className="crate-pre">
                      {crateView === 'formatted'
                        ? JSON.stringify(rocrate, null, 2)
                        : JSON.stringify(rocrate)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Inline Human Override Panel (Screen 06) */}
              {showOverride && !report.passed && (
                <div className="override-panel">
                  <div className="override-head">
                    <h3>Sign human override</h3>
                    <p>
                      Output unlocks, but <code>gateStatus: BLOCKED</code>,{' '}
                      <code>decision: force_approved</code>, your identifier, and written reason
                      stay permanently embedded in the RO-Crate receipt.
                    </p>
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="dg-approver">
                      Approver
                    </label>
                    <input
                      id="dg-approver"
                      className="input mono"
                      placeholder="approver@lab.edu"
                      value={approver}
                      onChange={(e) => setApprover(e.target.value)}
                    />
                  </div>
                  <div className="field-group">
                    <label
                      className={`field-label ${overrideTouched && !overrideReason.trim() ? 'error' : ''}`}
                      htmlFor="dg-override-reason"
                    >
                      Required: written justification for RO-Crate receipt.
                    </label>
                    <textarea
                      id="dg-override-reason"
                      className={`textarea ${overrideTouched && !overrideReason.trim() ? 'is-error' : ''}`}
                      rows={2}
                      placeholder="Explain why these invariant violations are intentionally accepted…"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                  </div>
                  <div className="override-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setShowOverride(false);
                        setOverrideTouched(false);
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-destructive btn-sm"
                      disabled={busy || (overrideTouched && !overrideReason.trim())}
                      onClick={() => void handleForceApprove()}
                    >
                      <ShieldWarning size={14} weight="regular" />
                      <span>Sign &amp; unlock output</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Sticky Review Footer (One Primary button per pane!) */}
              <div className="review-footer">
                {!report.passed && decision !== 'force_approved' ? (
                  <>
                    <div className="footer-left">
                      <button
                        type="button"
                        className="btn btn-destructive-secondary btn-sm"
                        onClick={() => setShowOverride((s) => !s)}
                      >
                        <Warning size={14} weight="regular" />
                        <span>Override…</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        title="Download blocked RO-Crate receipt JSON-LD"
                        onClick={() => {
                          if (!rocrate) return;
                          const fileName = `${datasetName}.ro-crate-metadata.json`;
                          downloadFile(fileName, JSON.stringify(rocrate, null, 2), 'application/ld+json');
                          setConsoleLog((prev) => `${prev}\n[export] Saved ${fileName}`);
                        }}
                      >
                        <DownloadSimple size={14} weight="regular" />
                        <span>Export receipt</span>
                      </button>
                    </div>
                    <div className="footer-right">
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy}
                        onClick={() => void handleRepairGemini()}
                      >
                        {busyMode === 'repair' ? (
                          <>
                            <span className="spinner" aria-hidden="true" />
                            <span>Repairing…</span>
                          </>
                        ) : (
                          <>
                            <Wrench size={16} weight="regular" />
                            <span>Fix &amp; re-run</span>
                          </>
                        )}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="footer-left">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          if (!rocrate) return;
                          const fileName = `${datasetName}.ro-crate-metadata.json`;
                          downloadFile(fileName, JSON.stringify(rocrate, null, 2), 'application/ld+json');
                          setConsoleLog((prev) => `${prev}\n[export] Saved ${fileName}`);
                        }}
                      >
                        <DownloadSimple size={14} weight="regular" />
                        <span>Export RO-Crate</span>
                      </button>
                    </div>
                    <div className="footer-right">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          const outName = `verified_${datasetName}`;
                          setDecision(report.passed ? 'committed' : 'force_approved');
                          downloadFile(outName, outputText);
                          setConsoleLog((prev) => `${prev}\n[export] Saved ${outName}`);
                        }}
                      >
                        <DownloadSimple size={16} weight="regular" />
                        <span>Download output</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Optional BYOK Gemini API Key Modal (Screen 06) */}
      {showKeyModal && (
        <div className="modal-backdrop" onClick={() => setShowKeyModal(false)}>
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dg-key-modal-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (apiKey.trim()) sessionStorage.setItem('diffgate_gemini_key', apiKey.trim());
              setShowKeyModal(false);
            }}
          >
            <div className="modal-body">
              <div className="modal-head">
                <h3 id="dg-key-modal-title" className="modal-title">
                  <GeminiLogo size={16} />
                  <span>Gemini API settings</span>
                </h3>
                <button
                  type="button"
                  className="modal-close-btn"
                  aria-label="Close Gemini API settings"
                  onClick={() => setShowKeyModal(false)}
                >
                  <X size={14} weight="regular" />
                </button>
              </div>
              <p>
                Hosted deployments use a server proxy automatically. Add a personal key only for
                local runs, stored only in <code>sessionStorage</code>.
              </p>
              <div className="modal-status-strip">
                <span className="modal-status-left">
                  <span className="modal-status-dot" aria-hidden="true" />
                  <span>{apiKey.trim() ? 'Using personal key' : 'Server proxy active'}</span>
                </span>
                <span className="modal-status-meta">0 raw rows sent</span>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="dg-api-key-input">
                  API key (optional)
                </label>
                <div className="input-with-action">
                  <input
                    id="dg-api-key-input"
                    type={showApiKey ? 'text' : 'password'}
                    autoComplete="off"
                    className="input mono"
                    placeholder="AIza••••••••••••••"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                  />
                  <button
                    type="button"
                    className="input-eye-btn"
                    aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                    onClick={() => setShowApiKey((v) => !v)}
                  >
                    {showApiKey ? <EyeSlash size={15} weight="regular" /> : <Eye size={15} weight="regular" />}
                  </button>
                </div>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="dg-model-input">
                  Model
                </label>
                <input
                  id="dg-model-input"
                  className="input mono"
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setApiKey('');
                  sessionStorage.removeItem('diffgate_gemini_key');
                }}
              >
                Clear key
              </button>
              <div className="modal-footer-right">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowKeyModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Save
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
