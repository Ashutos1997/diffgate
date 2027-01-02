"""DiffGate CLI: tamper-evident pre-commit gate for AI-assisted scientific datasets."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from diffgate.core import (
    GateContract,
    build_rocrate_metadata,
    create_lock,
    default_contract_for,
    parse_dataset,
    verify_transform,
)
from diffgate.core.gemini import audit_intent_vs_diff, draft_contract, repair_transform_script


_RUNNER_CODE = """
import importlib.util, pathlib, sys
script_path, in_path, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
spec = importlib.util.spec_from_file_location("diffgate_user_transform", script_path)
if spec is None or spec.loader is None:
    raise RuntimeError(f"Could not load Python module from {script_path}")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
if not hasattr(mod, "transform"):
    raise RuntimeError("Script must define `def transform(raw_text: str) -> str:`")
raw_text = pathlib.Path(in_path).read_text(encoding="utf-8")
result = mod.transform(raw_text)
if not isinstance(result, str):
    raise RuntimeError("transform() must return a str containing the transformed dataset.")
pathlib.Path(out_path).write_text(result, encoding="utf-8")
"""


def _execute_script_isolated(script_path: Path, raw_text: str, timeout_seconds: float = 30.0) -> str:
    """Execute a transform(raw_text) -> str script in an isolated subprocess with timeout and stripped env."""
    with tempfile.TemporaryDirectory(prefix="diffgate_run_") as tmpdir:
        tmp_path = Path(tmpdir)
        tmp_script = tmp_path / script_path.name
        in_file = tmp_path / "_input.txt"
        out_file = tmp_path / "_output.txt"
        shutil.copy2(script_path, tmp_script)
        in_file.write_text(raw_text, encoding="utf-8")

        safe_env = {
            "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
            "PYTHONDONTWRITEBYTECODE": "1",
            "PYTHONNOUSERSITE": "1",
            "LC_ALL": "C.UTF-8",
            "LANG": "C.UTF-8",
        }
        try:
            proc = subprocess.run(
                [sys.executable, "-c", _RUNNER_CODE, str(tmp_script), str(in_file), str(out_file)],
                cwd=tmpdir,
                env=safe_env,
                capture_output=True,
                text=True,
                timeout=timeout_seconds,
            )
        except subprocess.TimeoutExpired as exc:
            raise TimeoutError(
                f"Transform script exceeded timeout of {timeout_seconds:.1f}s and was terminated."
            ) from exc

        if proc.returncode != 0:
            err = (proc.stderr or proc.stdout or "").strip()
            raise RuntimeError(f"Transform script failed (exit {proc.returncode}): {err}")
        if not out_file.exists():
            raise RuntimeError("Transform script did not produce output.")
        return out_file.read_text(encoding="utf-8")


def _print_report(report) -> None:
    badge = "PASS" if report.passed else "BLOCKED"
    print(f"\n=== DiffGate Verdict: {badge} ({report.dataset_name} [{report.dataset_format}]) ===")
    print(f"Input SHA-256 : {report.input_sha256[:16]}... ({report.row_count_before} records)")
    print(f"Output SHA-256: {report.output_sha256[:16]}... ({report.row_count_after} records, delta={report.row_delta:+d})")
    if report.removed_ids:
        sample = ", ".join(report.removed_ids[:8])
        more = f" (+{len(report.removed_ids) - 8} more)" if len(report.removed_ids) > 8 else ""
        print(f"Removed IDs   : {sample}{more}")
    if report.removed_columns:
        print(f"Dropped Cols  : {', '.join(report.removed_columns)}")
    if report.claim_contradictions:
        print("\n[!] Claim vs. Diff Contradictions:")
        for c in report.claim_contradictions:
            print(f"  - {c}")
    if report.violations:
        print(f"\nViolations ({report.blocking_count} blocking, {report.warning_count} warnings):")
        for v in report.violations:
            print(f"  [{v['severity'].upper()}] {v['rule']}: {v['message']}")
    if report.unified_diff:
        print("\n--- Unified Diff (truncated) ---")
        print("\n".join(report.unified_diff.splitlines()[:40]))


def _cmd_lock(args: argparse.Namespace) -> int:
    data_path = Path(args.dataset)
    raw = data_path.read_text(encoding="utf-8")
    ds = parse_dataset(data_path.name, raw)
    lock = create_lock(ds.name, raw, ds.format, ds.record_count, ds.id_column)

    lock_path = Path(args.out_lock or f"{data_path}.diffgate.lock.json")
    contract_path = Path(args.out_contract or f"{data_path}.gate.json")

    if args.draft_gemini:
        contract = GateContract.from_dict(draft_contract(ds, researcher_note=args.note or ""))
    else:
        contract = default_contract_for(ds)

    lock_path.write_text(lock.to_json() + "\n", encoding="utf-8")
    contract_path.write_text(contract.to_json() + "\n", encoding="utf-8")
    print(f"Locked {data_path} ({ds.format}, {ds.record_count} records)")
    print(f"  SHA-256  : {lock.sha256}")
    print(f"  Lockfile : {lock_path}")
    print(f"  Contract : {contract_path}")
    return 0


def _load_contract(contract_arg: str | None, data_path: Path) -> GateContract | None:
    if contract_arg:
        return GateContract.from_json(Path(contract_arg).read_text(encoding="utf-8"))
    auto = Path(f"{data_path}.gate.json")
    if auto.exists():
        return GateContract.from_json(auto.read_text(encoding="utf-8"))
    return None


def _cmd_verify(args: argparse.Namespace) -> int:
    before_path = Path(args.before)
    after_path = Path(args.after)
    before_text = before_path.read_text(encoding="utf-8")
    after_text = after_path.read_text(encoding="utf-8")
    contract = _load_contract(args.contract, before_path)

    report = verify_transform(
        before_path.name,
        before_text,
        after_text,
        contract=contract,
        claimed_summary=args.claim or "",
    )
    if args.json:
        print(json.dumps(report.to_dict(), indent=2))
    else:
        _print_report(report)

    if args.export_crate:
        crate = build_rocrate_metadata(
            report=report,
            instruction=args.instruction or "Manual dataset transform verification",
            script_code="",
            claimed_summary=args.claim or "",
            decision="verified" if report.passed else "blocked",
        )
        Path(args.export_crate).write_text(json.dumps(crate, indent=2) + "\n", encoding="utf-8")
        if not args.json:
            print(f"\nExported RO-Crate manifest -> {args.export_crate}")

    return 0 if report.passed else 2


def _cmd_run(args: argparse.Namespace) -> int:
    data_path = Path(args.data)
    script_path = Path(args.script)
    raw = data_path.read_text(encoding="utf-8")
    script_code = script_path.read_text(encoding="utf-8")
    ds = parse_dataset(data_path.name, raw)
    contract = _load_contract(args.contract, data_path) or default_contract_for(ds)

    output_text = _execute_script_isolated(script_path, raw, timeout_seconds=args.timeout)
    report = verify_transform(
        data_path.name,
        raw,
        output_text,
        contract=contract,
        claimed_summary=args.claim or "",
    )
    _print_report(report)

    ai_audit = None
    if args.audit_gemini:
        ai_audit = audit_intent_vs_diff(
            instruction=args.instruction or "",
            claimed_summary=args.claim or "",
            report=report,
        )
        print("\n=== Gemini Intent-vs-Diff Audit ===")
        print(json.dumps(ai_audit, indent=2))

    if not report.passed and args.repair_gemini:
        print("\n[*] Asking Gemini to repair script against locked invariants...")
        repaired = repair_transform_script(
            dataset=ds,
            instruction=args.instruction or "Preserve all locked records and fulfill transform.",
            broken_script=script_code,
            report=report,
            contract=contract,
        )
        repaired_path = script_path.with_suffix(".repaired.py")
        repaired_path.write_text(repaired["script"] + "\n", encoding="utf-8")
        print(f"    Wrote repaired script -> {repaired_path}")
        print(f"    Fix notes: {repaired.get('fix_notes', '')}")
        output_text = _execute_script_isolated(repaired_path, raw, timeout_seconds=args.timeout)
        script_code = repaired["script"]
        report = verify_transform(
            data_path.name,
            raw,
            output_text,
            contract=contract,
            claimed_summary=repaired.get("claimed_summary", ""),
        )
        _print_report(report)

    decision = "blocked"
    if report.passed:
        decision = "committed" if args.out else "verified"
    elif args.force_reason:
        decision = "force_approved"

    if args.out and (report.passed or args.force_reason):
        Path(args.out).write_text(output_text, encoding="utf-8")
        print(f"\nCommitted output -> {args.out} (decision={decision})")
    elif args.out and not report.passed:
        print("\n[BLOCKED] Refusing to write output. Pass --force-reason '...' to log an override.")

    if args.export_crate:
        crate = build_rocrate_metadata(
            report=report,
            instruction=args.instruction or "",
            script_code=script_code,
            claimed_summary=args.claim or "",
            decision=decision,
            human_approver=args.approver,
            override_reason=args.force_reason,
            ai_audit_notes=json.dumps(ai_audit) if ai_audit else None,
        )
        Path(args.export_crate).write_text(json.dumps(crate, indent=2) + "\n", encoding="utf-8")
        print(f"Exported RO-Crate manifest -> {args.export_crate}")

    return 0 if (report.passed or args.force_reason) else 2


_PRE_COMMIT_HOOK = """#!/usr/bin/env bash
# Installed by `diffgate init` — blocks commits that break locked dataset contracts.
set -euo pipefail

staged_files=$(git diff --cached --name-only --diff-filter=ACM | grep -E '\\.(csv|tsv|fasta|fa|jsonl)$' || true)
[ -z "$staged_files" ] && exit 0

tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT

status=0
while IFS= read -r file; do
  [ -z "$file" ] && continue
  contract="${file}.gate.json"
  if [ ! -f "$contract" ]; then
    continue
  fi
  if ! git cat-file -e "HEAD:${file}" 2>/dev/null; then
    continue
  fi
  before="$tmpdir/$(basename "$file").before"
  after="$tmpdir/$(basename "$file").after"
  git show "HEAD:${file}" > "$before"
  git show ":${file}" > "$after"
  if ! python3 -m diffgate.cli.main verify "$before" "$after" --contract "$contract"; then
    echo "[DiffGate] Commit blocked: $file broke invariants in $contract" >&2
    status=2
  fi
done <<< "$staged_files"

exit "$status"
"""


def _cmd_init(args: argparse.Namespace) -> int:
    repo_dir = Path(args.repo_dir).resolve()
    hooks_dir = repo_dir / ".git" / "hooks"
    if not hooks_dir.exists():
        print(f"No .git/hooks directory found in {repo_dir}. Run `git init` first.")
        return 1

    hook_path = hooks_dir / "pre-commit"
    if hook_path.exists() and not args.force:
        existing = hook_path.read_text(encoding="utf-8", errors="ignore")
        if "diffgate init" not in existing:
            print(f"Existing pre-commit hook found at {hook_path}. Re-run with --force to replace it.")
            return 1

    hook_path.write_text(_PRE_COMMIT_HOOK, encoding="utf-8")
    hook_path.chmod(0o755)
    print(f"Installed DiffGate git pre-commit hook -> {hook_path}")
    print("Tip: run `diffgate lock <dataset>` to create a <dataset>.gate.json contract.")
    return 0


def _cmd_mcp(_args: argparse.Namespace) -> int:
    from diffgate.cli.mcp_server import run_mcp_server

    run_mcp_server()
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="diffgate",
        description="Tamper-evident pre-commit diff & provenance gate for AI-assisted scientific datasets.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_lock = sub.add_parser("lock", help="Create SHA-256 lockfile and invariant contract.")
    p_lock.add_argument("dataset", help="Path to CSV, ProteinGym CSV, FASTA, or SFT JSONL file.")
    p_lock.add_argument("--out-lock", help="Custom output path for lockfile JSON.")
    p_lock.add_argument("--out-contract", help="Custom output path for gate contract JSON.")
    p_lock.add_argument("--draft-gemini", action="store_true", help="Use Gemini API to draft domain invariants.")
    p_lock.add_argument("--note", help="Researcher note for Gemini contract drafting.")
    p_lock.set_defaults(func=_cmd_lock)

    p_verify = sub.add_parser("verify", help="Verify before/after dataset files deterministically.")
    p_verify.add_argument("before", help="Original locked dataset path.")
    p_verify.add_argument("after", help="Candidate transformed dataset path.")
    p_verify.add_argument("--contract", help="Path to gate.json contract.")
    p_verify.add_argument("--claim", help="Agent's claimed summary to check for contradictions.")
    p_verify.add_argument("--instruction", help="Original researcher instruction for receipt.")
    p_verify.add_argument("--export-crate", help="Write RO-Crate 1.1 JSON-LD manifest to path.")
    p_verify.add_argument("--json", action="store_true", help="Emit structured JSON report.")
    p_verify.set_defaults(func=_cmd_verify)

    p_run = sub.add_parser("run", help="Run a transform script in an isolated copy and gate commit.")
    p_run.add_argument("--data", required=True, help="Locked raw input dataset path.")
    p_run.add_argument("--script", required=True, help="Python file defining transform(raw_text) -> str.")
    p_run.add_argument("--out", help="Commit output path (only written on PASS or --force-reason).")
    p_run.add_argument("--contract", help="Path to gate.json contract.")
    p_run.add_argument("--instruction", help="Original researcher instruction.")
    p_run.add_argument("--claim", help="Agent's claimed summary.")
    p_run.add_argument("--approver", help="Human approver email/name for override sign-off.")
    p_run.add_argument("--force-reason", help="Explicit reason required to override a BLOCKED gate.")
    p_run.add_argument("--audit-gemini", action="store_true", help="Run Gemini Intent-vs-Diff audit.")
    p_run.add_argument("--repair-gemini", action="store_true", help="Attempt one-shot Gemini repair if blocked.")
    p_run.add_argument("--export-crate", help="Write RO-Crate 1.1 JSON-LD manifest to path.")
    p_run.add_argument(
        "--timeout",
        type=float,
        default=30.0,
        help="Max runtime in seconds for the isolated transform subprocess (default: 30).",
    )
    p_run.set_defaults(func=_cmd_run)

    p_init = sub.add_parser("init", help="Install a git pre-commit hook that verifies staged datasets.")
    p_init.add_argument("--repo-dir", default=".", help="Path to git repository root (default: .).")
    p_init.add_argument("--force", action="store_true", help="Overwrite an existing non-DiffGate pre-commit hook.")
    p_init.set_defaults(func=_cmd_init)

    p_mcp = sub.add_parser("mcp", help="Run DiffGate as an MCP stdio server (requires `pip install diffgate[mcp]`).")
    p_mcp.set_defaults(func=_cmd_mcp)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    sys.exit(main())
