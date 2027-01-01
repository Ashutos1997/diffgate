/* eslint-disable no-restricted-globals */
// Dedicated Web Worker running the exact pure-Python `diffgate.core` engine inside Pyodide WASM.
// Raw scientific datasets never leave the user's browser.

const PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';

const CORE_FILES = [
  'diffgate/__init__.py',
  'diffgate/core/__init__.py',
  'diffgate/core/hashlock.py',
  'diffgate/core/parsers.py',
  'diffgate/core/invariants.py',
  'diffgate/core/verifier.py',
  'diffgate/core/rocrate.py',
  'diffgate/core/gemini.py',
];

let pyodidePromise: Promise<any> | null = null;

async function ensurePyodide() {
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = (async () => {
    const mod = await import(/* @vite-ignore */ `${PYODIDE_BASE}pyodide.mjs`);
    const pyodide = await mod.loadPyodide({ indexURL: PYODIDE_BASE });

    pyodide.FS.mkdirTree('/py/diffgate/core');
    for (const rel of CORE_FILES) {
      const res = await fetch(`/py/${rel}`);
      if (!res.ok) throw new Error(`Failed to fetch /py/${rel}: HTTP ${res.status}`);
      const code = await res.text();
      pyodide.FS.writeFile(`/py/${rel}`, code);
    }

    await pyodide.runPythonAsync(`
import sys
if "/py" not in sys.path:
    sys.path.insert(0, "/py")
from diffgate.core import (
    GateContract,
    build_rocrate_metadata,
    default_contract_for,
    parse_dataset,
    sha256_text,
    verify_transform,
)
`);
    return pyodide;
  })();
  return pyodidePromise;
}

self.onmessage = async (event: MessageEvent) => {
  const { id, type, payload } = event.data;
  try {
    const pyodide = await ensurePyodide();

    if (type === 'warmup') {
      self.postMessage({ id, ok: true, result: { ready: true } });
      return;
    }

    if (type === 'inspect') {
      pyodide.globals.set('_dg_name', payload.name);
      pyodide.globals.set('_dg_raw', payload.rawText);
      const outJson = await pyodide.runPythonAsync(`
import json
_ds = parse_dataset(_dg_name, _dg_raw)
_contract = default_contract_for(_ds)
json.dumps({
    "name": _ds.name,
    "format": _ds.format,
    "record_count": _ds.record_count,
    "id_column": _ds.id_column,
    "columns": [c for c in _ds.columns if not c.startswith("__")],
    "sequence_columns": _ds.sequence_columns,
    "numeric_columns": _ds.numeric_columns,
    "sha256": sha256_text(_dg_raw),
    "default_contract": _contract.to_dict(),
    "sample_rows": _ds.records[:5],
})
`);
      self.postMessage({ id, ok: true, result: JSON.parse(outJson) });
      return;
    }

    if (type === 'run') {
      const t0 = performance.now();
      pyodide.globals.set('_dg_name', payload.name);
      pyodide.globals.set('_dg_raw', payload.rawText);
      pyodide.globals.set('_dg_script', payload.script);
      pyodide.globals.set('_dg_claim', payload.claimedSummary || '');
      pyodide.globals.set('_dg_instruction', payload.instruction || '');
      pyodide.globals.set('_dg_contract_json', JSON.stringify(payload.contract));
      pyodide.globals.set('_dg_decision', payload.decision || 'pending');
      pyodide.globals.set('_dg_approver', payload.humanApprover || '');
      pyodide.globals.set('_dg_reason', payload.overrideReason || '');
      pyodide.globals.set('_dg_audit', payload.aiAuditNotes || '');

      const outJson = await pyodide.runPythonAsync(`
import io, json, contextlib, traceback

_stdout_buf = io.StringIO()
_transformed = ""
_exec_error = None
_ns = {"__name__": "diffgate_sandbox"}

try:
    with contextlib.redirect_stdout(_stdout_buf):
        exec(compile(_dg_script, "transform.py", "exec"), _ns)
        if "transform" not in _ns or not callable(_ns["transform"]):
            raise ValueError("Script must define callable function: def transform(raw_text: str) -> str:")
        _transformed = _ns["transform"](_dg_raw)
        if not isinstance(_transformed, str):
            raise TypeError(f"transform() must return str, got {type(_transformed).__name__}")
except Exception:
    _exec_error = traceback.format_exc()

if _exec_error is not None:
    _result_json = json.dumps({
        "exec_error": _exec_error,
        "stdout": _stdout_buf.getvalue(),
    })
else:
    _contract = GateContract.from_json(_dg_contract_json)
    _report = verify_transform(
        _dg_name,
        _dg_raw,
        _transformed,
        contract=_contract,
        claimed_summary=_dg_claim,
    )
    _crate = build_rocrate_metadata(
        report=_report,
        instruction=_dg_instruction,
        script_code=_dg_script,
        claimed_summary=_dg_claim,
        decision=_dg_decision if _dg_decision != "pending" else ("committed" if _report.passed else "blocked"),
        human_approver=_dg_approver or None,
        override_reason=_dg_reason or None,
        ai_audit_notes=_dg_audit or None,
    )
    _result_json = json.dumps({
        "exec_error": None,
        "stdout": _stdout_buf.getvalue(),
        "output_text": _transformed,
        "report": _report.to_dict(),
        "rocrate": _crate,
    })

_result_json
`);
      const elapsedMs = Math.round(performance.now() - t0);
      const parsed = JSON.parse(outJson);
      self.postMessage({ id, ok: true, result: { ...parsed, elapsedMs } });
      return;
    }

    throw new Error(`Unknown worker message type: ${type}`);
  } catch (err: any) {
    self.postMessage({ id, ok: false, error: err?.message || String(err) });
  }
};
