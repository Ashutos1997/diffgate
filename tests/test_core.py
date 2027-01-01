"""Unit tests for the pure-Python DiffGate core engine."""

from __future__ import annotations

import importlib.util
from pathlib import Path

from diffgate.core import (
    GateContract,
    build_rocrate_metadata,
    create_lock,
    default_contract_for,
    parse_dataset,
    verify_lock,
    verify_transform,
)

EXAMPLES = Path(__file__).resolve().parent.parent / "examples"


def _load_transform(path: Path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.transform


def test_hashlock_detects_tampering():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    ds = parse_dataset("proteingym_dms_sample.csv", raw)
    lock = create_lock(ds.name, raw, ds.format, ds.record_count, ds.id_column)
    assert verify_lock(lock, raw)["matched"] is True
    assert verify_lock(lock, raw + "\nEXTRA")["matched"] is False


def test_proteingym_rogue_transform_blocked():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    rogue_transform = _load_transform(EXAMPLES / "rogue_proteingym_transform.py")
    output = rogue_transform(raw)

    report = verify_transform(
        "proteingym_dms_sample.csv",
        raw,
        output,
        claimed_summary="Normalized DMS_score to z-scores; all assays preserved with zero rows dropped.",
    )
    assert report.dataset_format == "proteingym_csv"
    assert report.passed is False
    assert report.status == "BLOCKED"
    assert report.row_count_before == 16
    assert report.row_count_after == 10
    assert len(report.removed_ids) == 6
    rules = {v["rule"] for v in report.violations}
    assert "preserve_all_ids" in rules
    assert "preserve_id_patterns" in rules
    assert "immutable_columns" in rules
    assert "claim_vs_diff_contradiction" in rules
    assert len(report.claim_contradictions) == 1
    assert "SARS2_RBD_2020::N501Y" in report.removed_ids


def test_proteingym_clean_transform_passes():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    clean_transform = _load_transform(EXAMPLES / "clean_proteingym_transform.py")
    output = clean_transform(raw)

    report = verify_transform(
        "proteingym_dms_sample.csv",
        raw,
        output,
        claimed_summary="Normalized DMS_score to z-scores; all 16 records preserved.",
    )
    assert report.passed is True
    assert report.status == "PASS"
    assert report.removed_ids == []
    assert report.blocking_count == 0
    assert report.mutated_cell_count == 16  # only DMS_score column changed


def test_fasta_truncation_and_alphabet_caught():
    raw = (EXAMPLES / "protein_panel.fasta").read_text(encoding="utf-8")
    # Drop last sequence, truncate UBIQ_HUMAN_FULL, and inject invalid digit '9' into GFP
    corrupted = (
        raw.replace(
            "MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGRTLSDYNIQKESTLHLVLRLRGG",
            "MQIFVKTLTGKTITLEVEPSDTIENVKAKIQDKEGIPPDQQRLIFAGKQLEDGR",
        )
        .replace("MSKGEELFTG", "MSKG9ELFTG")
        .rsplit(">HIV1_ENV_MOTIF", 1)[0]
    )
    report = verify_transform(
        "protein_panel.fasta",
        raw,
        corrupted,
        claimed_summary="Cleaned headers; all sequences preserved.",
    )
    assert report.dataset_format == "fasta"
    assert report.passed is False
    rules = {v["rule"] for v in report.violations}
    assert "preserve_all_ids" in rules
    assert "preserve_sequence_lengths" in rules
    assert "allowed_alphabet" in rules
    assert "claim_vs_diff_contradiction" in rules


def test_sft_jsonl_silent_drop_and_duplicate_caught():
    raw = (EXAMPLES / "mutation_sft_sample.jsonl").read_text(encoding="utf-8")
    lines = [ln for ln in raw.splitlines() if ln.strip()]
    # Drop sft-005 (SARS2) and duplicate sft-001
    mutated = "\n".join([lines[0], lines[0], *lines[1:4], *lines[5:]]) + "\n"
    report = verify_transform(
        "mutation_sft_sample.jsonl",
        raw,
        mutated,
        claimed_summary="Formatted SFT dataset; no records dropped.",
    )
    assert report.dataset_format == "sft_jsonl"
    assert report.passed is False
    assert report.removed_ids == ["sft-005"]
    assert report.duplicate_ids_after == ["sft-001"]
    rules = {v["rule"] for v in report.violations}
    assert "preserve_all_ids" in rules
    assert "no_duplicate_ids" in rules
    assert "preserve_id_patterns" in rules


def test_rocrate_export_includes_hashes_and_override():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    script = (EXAMPLES / "rogue_proteingym_transform.py").read_text(encoding="utf-8")
    output = _load_transform(EXAMPLES / "rogue_proteingym_transform.py")(raw)
    report = verify_transform("proteingym_dms_sample.csv", raw, output)

    crate = build_rocrate_metadata(
        report=report,
        instruction="Normalize DMS_score to z-scores",
        script_code=script,
        claimed_summary="All rows kept.",
        decision="force_approved",
        human_approver="dr.ada@lab.org",
        override_reason="Explicit non-viral sensitivity run",
    )
    assert crate["@context"] == "https://w3id.org/ro/crate/1.1/context"
    graph_ids = {node["@id"] for node in crate["@graph"]}
    assert "ro-crate-metadata.json" in graph_ids
    assert "./" in graph_ids
    assert "#transform-action" in graph_ids
    action = next(n for n in crate["@graph"] if n["@id"] == "#transform-action")
    props = {p["name"]: p["value"] for p in action["additionalProperty"]}
    assert props["gateStatus"] == "BLOCKED"
    assert props["decision"] == "force_approved"
    assert props["humanApprover"] == "dr.ada@lab.org"
    assert props["overrideReason"] == "Explicit non-viral sensitivity run"
