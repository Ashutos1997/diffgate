import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Download,
  FileCode2,
  KeyRound,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Upload,
  Wrench,
} from 'lucide-react';
import { DEMO_SCENARIOS } from './scenarios';
import {
  auditIntentVsDiff,
  generateTransformScript,
  repairTransformScript,
  type GeminiConfig,
} from './lib/geminiClient';
import type {
  DemoScenario,
  GateContract,
  GeminiAuditResult,
  ParsedPreview,
  VerificationReport,
} from './types';

type RightTab = 'diff' | 'violations' | 'crate';

interface WorkerRequest {
  resolve: (value: any) => void;
  reject: (err: Error) => void;
}

function downloadFile(name: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const pendingRef = useRef<Map<number, WorkerRequest>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pyReady, setPyReady] = useState(false);
  const [pyStatus, setPyStatus] = useState('Loading Pyodide WASM...');
  const [activeScenarioId, setActiveScenarioId] = useState<string>(DEMO_SCENARIOS[0].id);

  const [datasetName, setDatasetName] = useState<string>(DEMO_SCENARIOS[0].fileName);
  const [rawText, setRawText] = useState<string>('');
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [contract, setContract] = useState<GateContract | null>(null);
  const [patternsInput, setPatternsInput] = useState<string>('');

  const [instruction, setInstruction] = useState<string>(DEMO_SCENARIOS[0].instruction);
  const [script, setScript] = useState<string>(DEMO_SCENARIOS[0].rogueScript);
  const [claimedSummary, setClaimedSummary] = useState<string>(DEMO_SCENARIOS[0].rogueClaim);
  const [contextNote, setContextNote] = useState<string>(DEMO_SCENARIOS[0].contextNote);

  const [busy, setBusy] = useState(false);
  const [consoleLog, setConsoleLog] = useState<string>('[diffgate] Waiting for WASM sandbox...');
  const [execError, setExecError] = useState<string | null>(null);

  const [report, setReport] = useState<VerificationReport | null>(null);
  const [outputText, setOutputText] = useState<string>('');
  const [rocrate, setRocrate] = useState<Record<string, unknown> | null>(null);
  const [aiAudit, setAiAudit] = useState<GeminiAuditResult | null>(null);
  const [rightTab, setRightTab] = useState<RightTab>('diff');

  const [showOverride, setShowOverride] = useState(false);
  const [approver, setApprover] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [decision, setDecision] = useState<'pending' | 'committed' | 'force_approved'>('pending');

  const [showKeyModal, setShowKeyModal] = useState(false);
  const [apiKey, setApiKey] = useState(() => sessionStorage.getItem('diffgate_gemini_key') || '');
  const [modelId, setModelId] = useState('gemini-2.5-flash');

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
        setPyStatus('Pyodide ready');
        setConsoleLog('[sandbox] Pyodide WASM loaded. Pure-Python diffgate.core mounted locally.');
      } catch (err: any) {
        setPyStatus('WASM error');
        setConsoleLog(`[error] Failed to boot Pyodide: ${err.message}`);
      }
    })();

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  async function inspectDataset(name: string, text: string) {
    if (!pyReady) return;
    const res = await callWorker<ParsedPreview>('inspect', { name, rawText: text });
    setPreview(res);
    setContract(res.default_contract);
    setPatternsInput((res.default_contract.preserve_id_patterns || []).join(', '));
    setReport(null);
    setRocrate(null);
    setOutputText('');
    setAiAudit(null);
    setDecision('pending');
    setShowOverride(false);
    setExecError(null);
  }

  async function loadScenario(scenario: DemoScenario) {
    setActiveScenarioId(scenario.id);
    setDatasetName(scenario.fileName);
    setInstruction(scenario.instruction);
    setScript(scenario.rogueScript);
    setClaimedSummary(scenario.rogueClaim);
    setContextNote(scenario.contextNote);
    const res = await fetch(scenario.samplePath);
    const text = await res.text();
    setRawText(text);
    if (pyReady) {
      await inspectDataset(scenario.fileName, text);
      setConsoleLog(`[lock] Loaded ${scenario.fileName} (${text.length} bytes). Read-only SHA-256 lock applied.`);
    }
  }

  useEffect(() => {
    if (pyReady && !rawText) {
      void loadScenario(DEMO_SCENARIOS[0]);
    }
  }, [pyReady]);

  async function handleLocalUpload(file: File) {
    const text = await file.text();
    setActiveScenarioId('local');
    setDatasetName(file.name);
    setRawText(text);
    setContextNote('Local file loaded strictly in browser memory — raw rows never leave your machine.');
    setScript(`import csv, io\n\ndef transform(raw_text: str) -> str:\n    # Return modified dataset text\n    return raw_text\n`);
    setClaimedSummary('Transformed dataset; all records preserved.');
    await inspectDataset(file.name, text);
    setConsoleLog(`[lock] Local file ${file.name} (${text.length} bytes) locked in WASM memory.`);
  }

  async function runSandbox(opts?: {
    overrideScript?: string;
    overrideClaim?: string;
    overrideDecision?: 'pending' | 'committed' | 'force_approved';
    approverName?: string;
    reason?: string;
    auditNotes?: string;
  }) {
    if (!pyReady || !contract || !rawText) return;
    const runScript = opts?.overrideScript ?? script;
    const runClaim = opts?.overrideClaim ?? claimedSummary;
    const mergedContract: GateContract = {
      ...contract,
      preserve_id_patterns: patternsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    setBusy(true);
    setExecError(null);
    setAiAudit(null);
    try {
      const res = await callWorker('run', {
        name: datasetName,
        rawText,
        script: runScript,
        claimedSummary: runClaim,
        instruction,
        contract: mergedContract,
        decision: opts?.overrideDecision ?? 'pending',
        humanApprover: opts?.approverName ?? '',
        overrideReason: opts?.reason ?? '',
        aiAuditNotes: opts?.auditNotes ?? '',
      });
      if (res.exec_error) {
        setExecError(res.exec_error);
        setConsoleLog(`[sandbox error] Executed in ${res.elapsedMs}ms\n${res.stdout || ''}\n${res.exec_error}`);
        return;
      }
      setOutputText(res.output_text);
      setReport(res.report);
      setRocrate(res.rocrate);
      setDecision(opts?.overrideDecision ?? (res.report.passed ? 'pending' : 'pending'));
      setRightTab(res.report.passed ? 'diff' : 'violations');
      setConsoleLog(
        `[sandbox] Executed transform.py in ${res.elapsedMs}ms (exit 0).\n` +
          `[gate] Deterministic verifier -> ${res.report.status} ` +
          `(${res.report.blocking_count} blocking, ${res.report.warning_count} warnings, ` +
          `delta=${res.report.row_delta >= 0 ? '+' : ''}${res.report.row_delta} rows).\n` +
          (res.stdout ? `[stdout]\n${res.stdout}` : ''),
      );
    } catch (err: any) {
      setExecError(err.message);
      setConsoleLog(`[error] ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateGemini() {
    if (!preview || !contract) return;
    setBusy(true);
    setConsoleLog('[gemini] Synthesizing pure-stdlib transform(raw_text) script...');
    try {
      const generated = await generateTransformScript(preview, instruction, contract, geminiConfig);
      setScript(generated.script);
      setClaimedSummary(generated.claimed_summary);
      setConsoleLog('[gemini] Script synthesized. Running inside Pyodide sandbox...');
      await runSandbox({
        overrideScript: generated.script,
        overrideClaim: generated.claimed_summary,
      });
    } catch (err: any) {
      setConsoleLog(`[gemini error] ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleAuditGemini() {
    if (!report) return;
    setBusy(true);
    setConsoleLog('[gemini] Auditing original intent & claimed summary against deterministic diff...');
    try {
      const audit = await auditIntentVsDiff(instruction, claimedSummary, report, geminiConfig);
      setAiAudit(audit);
      setRightTab('violations');
      setConsoleLog(`[gemini audit] ${audit.verdict}: ${audit.headline}`);
    } catch (err: any) {
      setConsoleLog(`[gemini error] ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleRepairGemini() {
    if (!preview || !contract || !report) return;
    setBusy(true);
    setConsoleLog('[gemini] Repairing blocked script against locked contract invariants...');
    try {
      const fixed = await repairTransformScript(preview, instruction, script, report, contract, geminiConfig);
      setScript(fixed.script);
      setClaimedSummary(fixed.claimed_summary);
      setConsoleLog(`[gemini repair] ${fixed.fix_notes}\n[sandbox] Re-running repaired script through gate...`);
      await runSandbox({
        overrideScript: fixed.script,
        overrideClaim: fixed.claimed_summary,
      });
    } catch (err: any) {
      setConsoleLog(`[gemini error] ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleForceApprove() {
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

  const activeScenario = DEMO_SCENARIOS.find((s) => s.id === activeScenarioId);
  const lineCount = Math.max(1, script.split('\n').length);

  return (
    <div className="app-shell">
      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">
            <span className="brand-mark">
              <ShieldCheck size={14} strokeWidth={2.5} />
            </span>
            DiffGate
          </div>
          <span className="tagline">Pre-commit diff &amp; RO-Crate gate for AI-assisted science</span>
        </div>
        <div className="topbar-right">
          <span className="status-pill local">
            <Lock size={11} /> Raw data stays in browser
          </span>
          <span className={`status-pill ${pyReady ? 'ready' : ''}`}>{pyStatus}</span>
          <button className="btn btn-sm" onClick={() => setShowKeyModal(true)}>
            <KeyRound size={12} /> {apiKey ? 'API Key (BYOK)' : 'API Key'}
          </button>
        </div>
      </header>

      {/* 3-Pane IDE / Merge-Gate Workbench */}
      <main className="workbench">
        {/* LEFT PANE: Locked Files & Contract */}
        <section className="pane">
          <div className="pane-header">
            <span>Workspace &amp; gate.json</span>
            <button
              className="btn btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={!pyReady}
              title="Open local CSV, FASTA, or JSONL (never uploaded)"
            >
              <Upload size={11} /> Load File
            </button>
            <input
              ref={fileInputRef}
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

          <div className="pane-scroll">
            <p className="section-label">Sample Datasets (Read-Only)</p>
            <div className="scenario-list">
              {DEMO_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  className={`scenario-btn ${activeScenarioId === s.id ? 'active' : ''}`}
                  onClick={() => void loadScenario(s)}
                  disabled={!pyReady || busy}
                >
                  <div className="scenario-title">
                    <span>{s.label}</span>
                  </div>
                  <div className="scenario-sub">{s.badge}</div>
                </button>
              ))}
            </div>

            {preview && (
              <div className="hash-box">
                <div className="hash-row">
                  <span className="hash-key">file</span>
                  <span className="hash-val">{preview.name}</span>
                </div>
                <div className="hash-row">
                  <span className="hash-key">format</span>
                  <span className="hash-val">{preview.format}</span>
                </div>
                <div className="hash-row">
                  <span className="hash-key">records</span>
                  <span className="hash-val">{preview.record_count}</span>
                </div>
                <div className="hash-row">
                  <span className="hash-key">id_col</span>
                  <span className="hash-val">{preview.id_column}</span>
                </div>
                <div className="hash-row">
                  <span className="hash-key">sha256</span>
                  <span className="hash-val" title={preview.sha256}>
                    {preview.sha256.slice(0, 14)}…
                  </span>
                </div>
              </div>
            )}

            <hr className="divider" />

            <p className="section-label">Invariant Contract (Deterministic)</p>
            {contract && (
              <div>
                <label className="rule-toggle">
                  <code>preserve_all_ids</code>
                  <input
                    type="checkbox"
                    checked={contract.preserve_all_ids}
                    onChange={(e) => setContract({ ...contract, preserve_all_ids: e.target.checked })}
                  />
                </label>
                <label className="rule-toggle">
                  <code>no_duplicate_ids</code>
                  <input
                    type="checkbox"
                    checked={contract.no_duplicate_ids}
                    onChange={(e) => setContract({ ...contract, no_duplicate_ids: e.target.checked })}
                  />
                </label>
                <label className="rule-toggle">
                  <code>preserve_seq_lengths</code>
                  <input
                    type="checkbox"
                    checked={contract.preserve_sequence_lengths}
                    onChange={(e) =>
                      setContract({ ...contract, preserve_sequence_lengths: e.target.checked })
                    }
                  />
                </label>
                <label className="rule-toggle">
                  <code>block_claim_mismatch</code>
                  <input
                    type="checkbox"
                    checked={contract.block_on_claim_mismatch}
                    onChange={(e) =>
                      setContract({ ...contract, block_on_claim_mismatch: e.target.checked })
                    }
                  />
                </label>

                <label className="field-label">preserve_id_patterns (comma-sep regex)</label>
                <input
                  className="text-input mono-input"
                  value={patternsInput}
                  onChange={(e) => setPatternsInput(e.target.value)}
                  placeholder="SARS, HIV, IAV"
                />

                <label className="field-label">immutable_columns</label>
                <input
                  className="text-input mono-input"
                  value={contract.immutable_columns.join(', ')}
                  onChange={(e) =>
                    setContract({
                      ...contract,
                      immutable_columns: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="DMS_score_bin, target_seq"
                />
              </div>
            )}
          </div>
        </section>

        {/* CENTER PANE: Prompt + Script Editor + Console */}
        <section className="pane">
          <div className="pane-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <FileCode2 size={13} /> transform.py (Sandboxed)
            </span>
            <span className="mono-input" style={{ color: 'var(--text-dim)' }}>
              {datasetName}
            </span>
          </div>

          <div className="center-controls">
            <textarea
              className="textarea-input"
              rows={2}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Describe the scientific dataset transformation..."
            />
            {contextNote && <div className="context-note">{contextNote}</div>}
            <div className="action-row">
              {activeScenario && (
                <>
                  <button
                    className="btn btn-danger btn-sm"
                    disabled={!pyReady || busy}
                    onClick={() => {
                      setScript(activeScenario.rogueScript);
                      setClaimedSummary(activeScenario.rogueClaim);
                      void runSandbox({
                        overrideScript: activeScenario.rogueScript,
                        overrideClaim: activeScenario.rogueClaim,
                      });
                    }}
                  >
                    <AlertOctagon size={12} /> Run Rogue Demo
                  </button>
                  <button
                    className="btn btn-success btn-sm"
                    disabled={!pyReady || busy}
                    onClick={() => {
                      setScript(activeScenario.cleanScript);
                      setClaimedSummary(activeScenario.cleanClaim);
                      void runSandbox({
                        overrideScript: activeScenario.cleanScript,
                        overrideClaim: activeScenario.cleanClaim,
                      });
                    }}
                  >
                    <CheckCircle2 size={12} /> Run Clean
                  </button>
                </>
              )}
              <button className="btn btn-sm" disabled={!pyReady || busy} onClick={() => void handleGenerateGemini()}>
                <Sparkles size={12} /> Generate w/ Gemini
              </button>
              <button className="btn btn-primary btn-sm" disabled={!pyReady || busy} onClick={() => void runSandbox()}>
                <Play size={12} /> Run in Sandbox
              </button>
            </div>
          </div>

          <div className="editor-wrap">
            <div className="line-gutter" aria-hidden="true">
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              className="code-editor"
              value={script}
              onChange={(e) => setScript(e.target.value)}
              spellCheck={false}
            />
          </div>

          <div className="claim-bar">
            <label className="field-label" style={{ marginTop: 0 }}>
              agent_claimed_summary (checked deterministically against real diff)
            </label>
            <input
              className="text-input mono-input"
              value={claimedSummary}
              onChange={(e) => setClaimedSummary(e.target.value)}
              placeholder="e.g. All rows preserved with zero deletions."
            />
          </div>

          <div className={`console-box ${execError ? 'console-err' : report?.passed ? 'console-ok' : ''}`}>
            {consoleLog}
          </div>
        </section>

        {/* RIGHT PANE: Semantic Diff & Commit Gate */}
        <section className="pane">
          <div className={`gate-banner ${report ? (report.passed ? 'pass' : 'blocked') : 'idle'}`}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700 }}>
              {!report && 'GATE IDLE — Run sandbox to inspect diff'}
              {report && !report.passed && (
                <>
                  <AlertOctagon size={14} /> COMMIT BLOCKED · {report.blocking_count} blocking violation(s)
                </>
              )}
              {report && report.passed && (
                <>
                  <CheckCircle2 size={14} /> GATE PASS · {report.row_count_after}/{report.row_count_before} records intact
                </>
              )}
            </span>
            {report && (
              <span style={{ fontSize: 11 }}>
                Δrows={report.row_delta >= 0 ? `+${report.row_delta}` : report.row_delta}
              </span>
            )}
          </div>

          <div className="tabs-bar">
            <button
              className={`tab-btn ${rightTab === 'diff' ? 'active' : ''}`}
              onClick={() => setRightTab('diff')}
            >
              Unified Diff
            </button>
            <button
              className={`tab-btn ${rightTab === 'violations' ? 'active' : ''}`}
              onClick={() => setRightTab('violations')}
            >
              Violations &amp; Audit{report ? ` (${report.violations.length})` : ''}
            </button>
            <button
              className={`tab-btn ${rightTab === 'crate' ? 'active' : ''}`}
              onClick={() => setRightTab('crate')}
            >
              RO-Crate Receipt
            </button>
          </div>

          {!report ? (
            <div className="pane-scroll">
              <div className="empty-state">
                Click <strong>Run Rogue Demo</strong> to watch an unguarded ProteinGym / FASTA / SFT script exit cleanly
                with code <code>0</code> while silently dropping viral sequences or flipping a label—and see
                DiffGate&apos;s deterministic verifier freeze the commit mid-flight.
              </div>
            </div>
          ) : rightTab === 'diff' ? (
            <div className="diff-view">
              {(report.unified_diff || '(no byte differences)').split('\n').map((line, idx) => {
                let cls = '';
                if (line.startsWith('+++') || line.startsWith('---')) cls = 'meta';
                else if (line.startsWith('@@')) cls = 'hunk';
                else if (line.startsWith('+')) cls = 'add';
                else if (line.startsWith('-')) cls = 'del';
                return (
                  <div key={idx} className={`diff-line ${cls}`}>
                    {line || ' '}
                  </div>
                );
              })}
            </div>
          ) : rightTab === 'violations' ? (
            <div className="pane-scroll">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <span className="section-label" style={{ margin: 0 }}>
                  Deterministic Checks (Zero LLM)
                </span>
                <button className="btn btn-sm" disabled={busy} onClick={() => void handleAuditGemini()}>
                  <Sparkles size={11} /> Explain w/ Gemini
                </button>
              </div>

              {aiAudit && (
                <div className="violation-item audit">
                  <div className="violation-head">
                    <span className="chip info">GEMINI {aiAudit.verdict}</span>
                    <span>{aiAudit.headline}</span>
                  </div>
                  <ul style={{ margin: '4px 0 6px 16px', padding: 0, fontSize: 12, lineHeight: 1.5 }}>
                    {aiAudit.findings.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Recommended: {aiAudit.recommended_action}
                  </div>
                </div>
              )}

              {report.violations.length === 0 ? (
                <div className="empty-state" style={{ padding: '12px 0' }}>
                  All deterministic invariants passed. No dropped IDs, no protected subset losses, no schema drift.
                </div>
              ) : (
                report.violations.map((v, i) => (
                  <div key={i} className={`violation-item ${v.severity === 'warn' ? 'warn' : ''}`}>
                    <div className="violation-head">
                      <span className={`chip ${v.severity}`}>{v.severity}</span>
                      <span>{v.rule}</span>
                    </div>
                    <div style={{ fontSize: 12 }}>{v.message}</div>
                    {v.affected_ids.length > 0 && (
                      <div className="id-pills">
                        {v.affected_ids.map((rid) => (
                          <span key={rid} className="id-pill">
                            {rid}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}

              {report.mutated_cells.length > 0 && (
                <>
                  <p className="section-label" style={{ marginTop: 14 }}>
                    Cell-Level Mutations ({report.mutated_cell_count} total, showing first{' '}
                    {Math.min(12, report.mutated_cells.length)})
                  </p>
                  <table className="cell-diff-table">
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
                </>
              )}
            </div>
          ) : (
            <div className="pane-scroll" style={{ padding: 0 }}>
              <pre className="crate-pre">{JSON.stringify(rocrate, null, 2)}</pre>
            </div>
          )}

          {/* Sticky Commit Gate Footer */}
          <div className="commit-footer">
            {report && !report.passed && decision !== 'force_approved' && (
              <div className="action-row">
                <button
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={() => void handleRepairGemini()}
                >
                  <Wrench size={12} /> Reject &amp; Auto-Fix (Gemini)
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => setShowOverride((s) => !s)}
                >
                  Force Approve w/ Reason…
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    rocrate &&
                    downloadFile(
                      `${datasetName}.ro-crate-metadata.json`,
                      JSON.stringify(rocrate, null, 2),
                      'application/ld+json',
                    )
                  }
                >
                  <Download size={12} /> Export Blocked Receipt
                </button>
              </div>
            )}

            {showOverride && report && !report.passed && (
              <div className="override-form">
                <input
                  className="text-input mono-input"
                  placeholder="approver@lab.org"
                  value={approver}
                  onChange={(e) => setApprover(e.target.value)}
                />
                <input
                  className="text-input"
                  placeholder="Required reason logged into RO-Crate..."
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                />
                <button
                  className="btn btn-danger btn-sm"
                  disabled={!overrideReason.trim() || busy}
                  onClick={() => void handleForceApprove()}
                >
                  Sign Override
                </button>
              </div>
            )}

            {report && (report.passed || decision === 'force_approved') && (
              <div className="action-row">
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => {
                    setDecision(report.passed ? 'committed' : 'force_approved');
                    downloadFile(`verified_${datasetName}`, outputText);
                  }}
                >
                  <Download size={12} /> Commit &amp; Download Output
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    rocrate &&
                    downloadFile(
                      `${datasetName}.ro-crate-metadata.json`,
                      JSON.stringify(rocrate, null, 2),
                      'application/ld+json',
                    )
                  }
                >
                  <Download size={12} /> Export RO-Crate (.json)
                </button>
              </div>
            )}

            {!report && (
              <span style={{ fontSize: 11, color: 'var(--text-dim)', fontFamily: 'var(--mono)' }}>
                Commit gate armed — output cannot be exported until deterministic invariants pass or an override is signed.
              </span>
            )}
          </div>
        </section>
      </main>

      {/* Optional BYOK Gemini API Key Modal */}
      {showKeyModal && (
        <div className="modal-backdrop" onClick={() => setShowKeyModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Gemini API Settings</h3>
            <p>
              By default, hosted deployments call <code>/api/gemini</code> so judges need zero setup. For local dev or
              unlimited runs, paste your own key — stored only in browser <code>sessionStorage</code>.
            </p>
            <div>
              <label className="field-label">GEMINI_API_KEY (optional)</label>
              <input
                type="password"
                className="text-input mono-input"
                placeholder="AIza..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Model</label>
              <input
                className="text-input mono-input"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
              />
            </div>
            <div className="action-row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
              <button
                className="btn btn-sm"
                onClick={() => {
                  setApiKey('');
                  sessionStorage.removeItem('diffgate_gemini_key');
                }}
              >
                Clear Key
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  if (apiKey.trim()) sessionStorage.setItem('diffgate_gemini_key', apiKey.trim());
                  setShowKeyModal(false);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
