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


def test_empty_and_header_only_csv_blocked():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    header_only = raw.splitlines()[0] + "\n"

    report_empty = verify_transform("proteingym_dms_sample.csv", raw, "")
    assert report_empty.passed is False
    assert report_empty.row_count_after == 0
    assert len(report_empty.removed_ids) == 16

    report_header = verify_transform("proteingym_dms_sample.csv", raw, header_only)
    assert report_header.passed is False
    assert report_header.row_count_after == 0
    assert len(report_header.removed_ids) == 16


def test_crlf_and_trailing_whitespace_csv_passes():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    clean_transform = _load_transform(EXAMPLES / "clean_proteingym_transform.py")
    output = clean_transform(raw)
    crlf_output = output.replace("\n", "\r\n") + "\r\n\r\n"

    report = verify_transform(
        "proteingym_dms_sample.csv",
        raw,
        crlf_output,
        claimed_summary="Normalized DMS_score to z-scores; all 16 records preserved.",
    )
    assert report.passed is True
    assert report.blocking_count == 0
    assert report.row_count_after == 16


def test_new_nan_in_numeric_column_caught():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    lines = raw.splitlines()
    # Replace first numeric DMS_score value with NaN
    parts = lines[1].split(",")
    header = lines[0].split(",")
    idx = header.index("DMS_score")
    parts[idx] = "NaN"
    mutated = "\n".join([lines[0], ",".join(parts), *lines[2:]]) + "\n"

    report = verify_transform(
        "proteingym_dms_sample.csv",
        raw,
        mutated,
        claimed_summary="Normalized DMS_score; zero NaNs introduced.",
    )
    assert report.passed is False
    assert any(v["rule"] == "max_new_nans" for v in report.violations)


def test_missing_locked_column_in_csv_blocked():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    lines = raw.splitlines()
    header = lines[0].split(",")
    drop_idx = header.index("DMS_score_bin")
    stripped = [
        ",".join(col for i, col in enumerate(line.split(",")) if i != drop_idx)
        for line in lines
    ]
    report = verify_transform(
        "proteingym_dms_sample.csv",
        raw,
        "\n".join(stripped) + "\n",
        claimed_summary="All columns preserved.",
    )
    assert report.passed is False
    assert "DMS_score_bin" in report.removed_columns


def test_generic_csv_duplicate_id_and_rocrate_labels():
    raw = "id,label,score\nA1,ok,1.0\nA2,ok,2.0\nA3,bad,3.0\n"
    dup_out = "id,label,score\nA1,ok,1.5\nA1,ok,2.0\nA3,bad,3.0\n"
    report_blocked = verify_transform("lab_assay.csv", raw, dup_out)
    assert report_blocked.passed is False
    assert report_blocked.duplicate_ids_after == ["A1"]
    assert "A2" in report_blocked.removed_ids

    clean_out = "id,label,score\nA1,ok,1.5\nA2,ok,2.5\nA3,bad,3.5\n"
    report_pass = verify_transform("lab_assay.csv", raw, clean_out)
    assert report_pass.passed is True

    def out_name(r, d):
        c = build_rocrate_metadata(r, "scale scores", "def transform(x): return x", decision=d)
        return next(n["name"] for n in c["@graph"] if n["@id"].startswith("#output-"))

    assert "(blocked output)" in out_name(report_blocked, "pending")
    assert "(overridden output)" in out_name(report_blocked, "force_approved")
    assert "(verified output)" in out_name(report_pass, "committed")
    assert (
        next(
            n["name"]
            for n in build_rocrate_metadata(report_pass, "scale", "def transform(x): return x")["@graph"]
            if n["@id"] == "#agent-model"
        )
        == "gemini-3.5-flash-lite"
    )


def test_tsv_and_custom_contract_roundtrip():
    raw = "id\tvalue\nS1\t10\nS2\t20\n"
    ds = parse_dataset("counts.tsv", raw)
    assert ds.record_count == 2
    contract = default_contract_for(ds)
    assert isinstance(contract, GateContract)
    out = "id\tvalue\nS1\t100\n"
    report = verify_transform("counts.tsv", raw, out, contract)
    assert report.passed is False
    assert report.removed_ids == ["S2"]


def test_rocrate_includes_evaluated_rules_and_numeric_stats():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    script_path = EXAMPLES / "rogue_proteingym_transform.py"
    script = script_path.read_text(encoding="utf-8")
    out = _load_transform(script_path)(raw)
    report = verify_transform(
        "proteingym_dms_sample.csv",
        raw,
        out,
        claimed_summary="All assays preserved with zero rows dropped.",
    )
    crate = build_rocrate_metadata(
        report=report,
        instruction="Normalize DMS_score to z-scores.",
        script_code=script,
        claimed_summary="All assays preserved with zero rows dropped.",
    )
    action = next(item for item in crate["@graph"] if item["@id"] == "#transform-action")
    props = {p["name"]: p["value"] for p in action["additionalProperty"]}
    assert "evaluatedRules" in props
    assert "numericStats" in props
    import json
    evaluated = json.loads(props["evaluatedRules"])
    by_rule = {e["rule"]: e["status"] for e in evaluated}
    assert len(evaluated) == 14
    assert by_rule["preserve_all_ids"] == "fail"
    assert by_rule["immutable_columns"] == "fail"
    assert by_rule["no_duplicate_ids"] == "pass"
    assert by_rule["stat_bounds"] == "pass"
    assert by_rule["expected_intent"] == "pass"
    stats = json.loads(props["numericStats"])
    assert "DMS_score.before" in stats and "DMS_score.after" in stats
    assert {"null_rate", "p25", "p75", "median", "std"}.issubset(stats["DMS_score.before"].keys())
    cat_stats = json.loads(props["categoricalStats"])
    assert cat_stats["taxon.before"].get("virus", 0) == 6
    assert cat_stats["taxon.after"].get("virus", 0) == 0


def test_stat_bounds_blocks_semantic_drift():
    raw = "id,score\nA,10\nB,20\nC,30\nD,40\n"
    contract = GateContract(
        name="bounds-test",
        stat_bounds={
            "score": {
                "min": 0.0,
                "max": 50.0,
                "max_mean_shift": 5.0,
                "max_std_ratio": 1.5,
                "max_null_rate_delta": 0.0,
            }
        },
    )
    # Valid transform inside bounds passes
    ok_out = "id,score\nA,12\nB,22\nC,32\nD,42\n"
    r_ok = verify_transform("bounds.csv", raw, ok_out, contract)
    assert r_ok.passed is True

    # Wrong denominator scaling (10x) breaks max, max_mean_shift, and max_std_ratio
    bad_scale = "id,score\nA,100\nB,200\nC,300\nD,400\n"
    r_bad = verify_transform("bounds.csv", raw, bad_scale, contract)
    assert r_bad.passed is False
    bound_metrics = {v["details"]["metric"] for v in r_bad.violations if v["rule"] == "stat_bounds"}
    assert {"max", "max_mean_shift", "max_std_ratio"}.issubset(bound_metrics)

    # Round-trip contract serialization keeps stat_bounds
    reloaded = GateContract.from_json(contract.to_json())
    assert reloaded.stat_bounds["score"]["max"] == 50.0


def test_cli_isolated_runner_timeout_and_stripped_env():
    import os
    import tempfile
    from diffgate.cli.main import _execute_script_isolated

    os.environ["DIFFGATE_TEST_SECRET"] = "must-not-leak"
    try:
        with tempfile.TemporaryDirectory() as td:
            leak_script = Path(td) / "leak.py"
            leak_script.write_text(
                "import os\n"
                "def transform(raw_text: str) -> str:\n"
                "    return os.environ.get('DIFFGATE_TEST_SECRET', 'STRIPPED')\n",
                encoding="utf-8",
            )
            assert _execute_script_isolated(leak_script, "x", timeout_seconds=5.0) == "STRIPPED"

            hang_script = Path(td) / "hang.py"
            hang_script.write_text(
                "import time\n"
                "def transform(raw_text: str) -> str:\n"
                "    time.sleep(5)\n"
                "    return raw_text\n",
                encoding="utf-8",
            )
            try:
                _execute_script_isolated(hang_script, "x", timeout_seconds=0.3)
                raise AssertionError("Expected TimeoutError")
            except TimeoutError:
                pass
    finally:
        os.environ.pop("DIFFGATE_TEST_SECRET", None)


def test_cli_init_installs_pre_commit_hook():
    import os
    import stat
    import tempfile
    from diffgate.cli.main import main as cli_main

    with tempfile.TemporaryDirectory() as td:
        repo = Path(td)
        hooks = repo / ".git" / "hooks"
        hooks.mkdir(parents=True)

        # Installs clean executable hook
        rc = cli_main(["init", "--repo-dir", str(repo)])
        assert rc == 0
        hook = hooks / "pre-commit"
        assert hook.exists()
        assert "diffgate init" in hook.read_text(encoding="utf-8")
        assert bool(os.stat(hook).st_mode & stat.S_IXUSR)

        # Refuses to overwrite unrelated existing hook without --force
        hook.write_text("#!/bin/sh\necho custom\n", encoding="utf-8")
        assert cli_main(["init", "--repo-dir", str(repo)]) == 1
        assert cli_main(["init", "--repo-dir", str(repo), "--force"]) == 0
        assert "diffgate init" in hook.read_text(encoding="utf-8")


def test_expected_intent_verifies_positive_edit():
    raw = (EXAMPLES / "proteingym_dms_sample.csv").read_text(encoding="utf-8")
    clean_out = _load_transform(EXAMPLES / "clean_proteingym_transform.py")(raw)

    contract = GateContract(
        name="zscore-intent",
        expected_changed_columns=["DMS_score"],
        expected_stats={"DMS_score": {"mean": 0.0, "std": 1.0, "tol": 0.05}},
    )

    # Clean z-score transform fulfills positive intent
    r_ok = verify_transform("proteingym_dms_sample.csv", raw, clean_out, contract)
    assert r_ok.passed is True

    # No-op script breaks BOTH expected_changed_columns and expected_stats
    r_noop = verify_transform("proteingym_dms_sample.csv", raw, raw, contract)
    assert r_noop.passed is False
    intent_hits = [v for v in r_noop.violations if v["rule"] == "expected_intent"]
    assert len(intent_hits) >= 2

    # Round-trip contract serialization keeps expected_* fields
    reloaded = GateContract.from_json(contract.to_json())
    assert reloaded.expected_changed_columns == ["DMS_score"]
    assert reloaded.expected_stats["DMS_score"]["std"] == 1.0
