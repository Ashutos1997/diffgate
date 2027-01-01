"""Optional MCP server exposing DiffGate's tamper-evident commit gate to AI coding agents.

Install optional dependency: `pip install diffgate[mcp]`
Run via: `diffgate mcp`
"""

from __future__ import annotations

import json
from pathlib import Path
import tempfile

from diffgate.cli.main import _execute_script_isolated
from diffgate.core import (
    GateContract,
    build_rocrate_metadata,
    create_lock,
    default_contract_for,
    parse_dataset,
    verify_transform,
)


def run_mcp_server() -> None:
    try:
        from mcp.server.fastmcp import FastMCP  # type: ignore[import-not-found]
    except ImportError as exc:
        raise SystemExit(
            "MCP support requires optional dependency `mcp`. Install with: pip install 'diffgate[mcp]'"
        ) from exc

    mcp = FastMCP("diffgate")

    @mcp.tool()
    def lock_dataset(path: str) -> str:
        """SHA-256 lock a scientific dataset (CSV, ProteinGym CSV, FASTA, SFT JSONL) and generate a starter contract."""
        p = Path(path)
        raw = p.read_text(encoding="utf-8")
        ds = parse_dataset(p.name, raw)
        lock = create_lock(ds.name, raw, ds.format, ds.record_count, ds.id_column)
        contract = default_contract_for(ds)
        Path(f"{p}.diffgate.lock.json").write_text(lock.to_json() + "\n", encoding="utf-8")
        Path(f"{p}.gate.json").write_text(contract.to_json() + "\n", encoding="utf-8")
        return json.dumps({"lock": lock.to_dict(), "contract": contract.to_dict()}, indent=2)

    @mcp.tool()
    def gated_transform(
        data_path: str,
        output_path: str,
        script_code: str,
        instruction: str,
        claimed_summary: str = "",
        contract_path: str = "",
        crate_path: str = "",
    ) -> str:
        """Execute a Python transform(raw_text)->str script on an isolated copy and block commit if invariants break."""
        src = Path(data_path)
        raw = src.read_text(encoding="utf-8")
        ds = parse_dataset(src.name, raw)
        contract = (
            GateContract.from_json(Path(contract_path).read_text(encoding="utf-8"))
            if contract_path
            else default_contract_for(ds)
        )
        with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8") as tmp:
            tmp.write(script_code)
            script_file = Path(tmp.name)
        try:
            transformed = _execute_script_isolated(script_file, raw)
        finally:
            script_file.unlink(missing_ok=True)

        report = verify_transform(
            src.name,
            raw,
            transformed,
            contract=contract,
            claimed_summary=claimed_summary,
        )
        if report.passed:
            Path(output_path).write_text(transformed, encoding="utf-8")

        if crate_path:
            crate = build_rocrate_metadata(
                report=report,
                instruction=instruction,
                script_code=script_code,
                claimed_summary=claimed_summary,
                decision="committed" if report.passed else "blocked",
            )
            Path(crate_path).write_text(json.dumps(crate, indent=2) + "\n", encoding="utf-8")

        return json.dumps(
            {
                "committed": report.passed,
                "status": report.status,
                "row_count_before": report.row_count_before,
                "row_count_after": report.row_count_after,
                "removed_ids": report.removed_ids,
                "removed_columns": report.removed_columns,
                "violations": report.violations,
                "claim_contradictions": report.claim_contradictions,
            },
            indent=2,
        )

    mcp.run()
