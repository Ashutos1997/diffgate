"""Deterministic semantic diff & pre-commit verification gate (zero LLM calls)."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
import difflib
import math
import re
import statistics
from typing import Any

from .hashlock import sha256_text
from .invariants import GateContract, InvariantViolation, default_contract_for
from .parsers import ParsedDataset, parse_dataset

_MISSING_TOKENS = {"", "na", "nan", "null", "none"}

_PRESERVATION_CLAIM_RE = re.compile(
    r"\b("
    r"all\s+(?:\d+\s+)?(?:rows|records|sequences|assays|samples|entries)\s+(?:preserved|kept|retained|intact)|"
    r"no\s+(?:rows|records|sequences|assays|data|samples|entries)\s+(?:dropped|deleted|removed|lost)|"
    r"nothing\s+(?:dropped|deleted|removed)|"
    r"0\s+(?:rows|records|sequences|assays)\s+(?:dropped|deleted|removed)|"
    r"zero\s+(?:rows|records|sequences|assays)\s+(?:dropped|deleted|removed)|"
    r"preserved\s+all"
    r")\b",
    re.IGNORECASE,
)


@dataclass
class VerificationReport:
    status: str  # "PASS" | "BLOCKED"
    passed: bool
    dataset_name: str
    dataset_format: str
    id_column: str
    input_sha256: str
    output_sha256: str
    bytes_unchanged: bool
    row_count_before: int
    row_count_after: int
    row_delta: int
    row_drop_pct: float
    removed_ids: list[str]
    added_ids: list[str]
    duplicate_ids_after: list[str]
    removed_columns: list[str]
    added_columns: list[str]
    mutated_cells: list[dict[str, str]]
    mutated_cell_count: int
    numeric_stats: dict[str, dict[str, float | int | None]]
    violations: list[dict[str, Any]]
    claim_contradictions: list[str]
    unified_diff: str
    contract_name: str
    blocking_count: int
    warning_count: int
    categorical_stats: dict[str, dict[str, int]] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _column_numeric_summary(records: list[dict[str, str]], col: str) -> dict[str, float | int | None]:
    vals: list[float] = []
    nans = 0
    for rec in records:
        raw = (rec.get(col) or "").strip()
        if raw.lower() in _MISSING_TOKENS:
            nans += 1
            continue
        try:
            num = float(raw)
            if math.isnan(num) or math.isinf(num):
                nans += 1
            else:
                vals.append(num)
        except ValueError:
            nans += 1

    total = len(vals) + nans
    if not vals:
        return {
            "count": 0,
            "nan_count": nans,
            "null_rate": round(nans / total, 4) if total else 0.0,
            "mean": None,
            "median": None,
            "p25": None,
            "p75": None,
            "std": None,
            "min": None,
            "max": None,
        }

    svals = sorted(vals)

    def _pct(q: float) -> float:
        if len(svals) == 1:
            return svals[0]
        pos = (len(svals) - 1) * q
        lo = int(math.floor(pos))
        hi = int(math.ceil(pos))
        if lo == hi:
            return svals[lo]
        return svals[lo] + (svals[hi] - svals[lo]) * (pos - lo)

    return {
        "count": len(vals),
        "nan_count": nans,
        "null_rate": round(nans / total, 4) if total else 0.0,
        "mean": round(statistics.fmean(vals), 6),
        "median": round(statistics.median(svals), 6),
        "p25": round(_pct(0.25), 6),
        "p75": round(_pct(0.75), 6),
        "std": round(statistics.pstdev(vals), 6) if len(vals) > 1 else 0.0,
        "min": round(svals[0], 6),
        "max": round(svals[-1], 6),
    }


def _column_categorical_summary(
    records: list[dict[str, str]],
    col: str,
    top_k: int = 5,
) -> dict[str, int]:
    counts: dict[str, int] = {}
    for rec in records:
        val = (rec.get(col) or "").strip()
        key = val if val and val.lower() not in _MISSING_TOKENS else "<missing>"
        counts[key] = counts.get(key, 0) + 1
    ordered = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    return dict(ordered[:top_k])


def _check_claim_contradictions(
    claimed_summary: str,
    removed_ids: list[str],
    removed_columns: list[str],
    truncated_seq_ids: list[str],
) -> list[str]:
    if not claimed_summary or not claimed_summary.strip():
        return []
    contradictions: list[str] = []
    match = _PRESERVATION_CLAIM_RE.search(claimed_summary)
    if match:
        phrase = match.group(0)
        if removed_ids:
            contradictions.append(
                f'Agent claimed "{phrase}", but {len(removed_ids)} record(s) were removed (e.g., {", ".join(removed_ids[:5])}).'
            )
        elif truncated_seq_ids:
            contradictions.append(
                f'Agent claimed "{phrase}", but {len(truncated_seq_ids)} sequence(s) changed length or were truncated.'
            )
    if re.search(r"\bschema\s+unchanged\b|\bno\s+columns?\s+(?:dropped|removed)\b", claimed_summary, re.IGNORECASE):
        if removed_columns:
            contradictions.append(
                f"Agent claimed schema/columns were unchanged, but dropped: {', '.join(removed_columns)}."
            )
    return contradictions


def _index_by_id(dataset: ParsedDataset) -> dict[str, dict[str, str]]:
    indexed: dict[str, dict[str, str]] = {}
    for rec in dataset.records:
        rid = rec.get(dataset.id_column, "")
        if rid not in indexed:
            indexed[rid] = rec
    return indexed


def _build_unified_diff(name: str, before_text: str, after_text: str, max_lines: int = 240) -> str:
    diff_lines = list(
        difflib.unified_diff(
            before_text.splitlines(),
            after_text.splitlines(),
            fromfile=f"a/{name} (locked)",
            tofile=f"b/{name} (sandbox)",
            lineterm="",
            n=2,
        )
    )
    if len(diff_lines) > max_lines:
        omitted = len(diff_lines) - max_lines
        diff_lines = diff_lines[:max_lines] + [f"... ({omitted} more diff lines truncated) ..."]
    return "\n".join(diff_lines)


def verify_transform(
    dataset_name: str,
    before_text: str,
    after_text: str,
    contract: GateContract | None = None,
    claimed_summary: str = "",
    max_cell_diffs: int = 50,
    max_affected_ids: int = 25,
) -> VerificationReport:
    """Compare raw input vs sandbox output strictly deterministically."""
    before_ds = parse_dataset(dataset_name, before_text)
    after_ds = parse_dataset(dataset_name, after_text, fmt=before_ds.format)
    active_contract = contract or default_contract_for(before_ds)

    input_hash = sha256_text(before_text)
    output_hash = sha256_text(after_text)

    before_ids = set(before_ds.id_counts().keys())
    after_counts = after_ds.id_counts()
    after_ids = set(after_counts.keys())

    removed_ids = sorted(before_ids - after_ids)
    added_ids = sorted(after_ids - before_ids)
    duplicate_ids_after = sorted(rid for rid, cnt in after_counts.items() if cnt > 1)

    before_cols = [c for c in before_ds.columns if not c.startswith("__")]
    after_cols = [c for c in after_ds.columns if not c.startswith("__")]
    removed_columns = [c for c in before_cols if c not in after_cols]
    added_columns = [c for c in after_cols if c not in before_cols]

    row_before = before_ds.record_count
    row_after = after_ds.record_count
    row_delta = row_after - row_before
    row_drop_pct = round(
        ((row_before - row_after) / row_before * 100.0) if row_before > 0 and row_after < row_before else 0.0,
        2,
    )

    violations: list[InvariantViolation] = []

    # 1. Missing / dropped records
    if active_contract.preserve_all_ids and removed_ids:
        violations.append(
            InvariantViolation(
                rule="preserve_all_ids",
                severity="block",
                message=f"{len(removed_ids)} locked record ID(s) disappeared from output.",
                affected_ids=removed_ids[:max_affected_ids],
                details={"removed_count": len(removed_ids)},
            )
        )
    elif row_drop_pct > active_contract.max_row_drop_pct:
        violations.append(
            InvariantViolation(
                rule="max_row_drop_pct",
                severity="block",
                message=f"Row drop of {row_drop_pct}% exceeds contract limit ({active_contract.max_row_drop_pct}%).",
                affected_ids=removed_ids[:max_affected_ids],
                details={"row_drop_pct": row_drop_pct, "limit_pct": active_contract.max_row_drop_pct},
            )
        )

    # 2. Protected ID / metadata patterns (e.g. ProteinGym viral assays, SFT viral proteins)
    before_idx = _index_by_id(before_ds)
    _SEARCH_FIELDS = (before_ds.id_column, "DMS_id", "protein", "taxon", "description")
    for pattern in active_contract.preserve_id_patterns:
        try:
            rx = re.compile(pattern, re.IGNORECASE)
        except re.error:
            continue
        missing_protected: list[str] = []
        for rid in removed_ids:
            rec = before_idx.get(rid, {})
            haystack = " ".join(str(rec.get(f, "")) for f in _SEARCH_FIELDS if rec.get(f))
            if rx.search(haystack or rid):
                missing_protected.append(rid)
        if missing_protected:
            violations.append(
                InvariantViolation(
                    rule="preserve_id_patterns",
                    severity="block",
                    message=f"Protected subset matching /{pattern}/ lost {len(missing_protected)} record(s).",
                    affected_ids=missing_protected[:max_affected_ids],
                    details={"pattern": pattern, "removed_count": len(missing_protected)},
                )
            )

    # 3. Duplicate IDs introduced
    before_dups = {rid for rid, cnt in before_ds.id_counts().items() if cnt > 1}
    new_dups = sorted(set(duplicate_ids_after) - before_dups)
    if active_contract.no_duplicate_ids and new_dups:
        violations.append(
            InvariantViolation(
                rule="no_duplicate_ids",
                severity="block",
                message=f"{len(new_dups)} duplicate record ID(s) introduced in output.",
                affected_ids=new_dups[:max_affected_ids],
                details={"duplicate_count": len(new_dups)},
            )
        )

    # 4. Dropped schema columns
    expected_cols = active_contract.preserve_columns or before_cols
    missing_cols = [c for c in expected_cols if c not in after_cols]
    if missing_cols:
        violations.append(
            InvariantViolation(
                rule="preserve_columns",
                severity="block",
                message=f"Required column(s) dropped from output: {', '.join(missing_cols)}.",
                affected_ids=missing_cols,
            )
        )

    # 5. Cell-level diff, immutable columns, and sequence checks
    before_idx = _index_by_id(before_ds)
    after_idx = _index_by_id(after_ds)
    shared_ids = sorted(before_ids & after_ids)
    shared_cols = [c for c in before_cols if c in after_cols]

    mutated_cells: list[dict[str, str]] = []
    mutated_cell_count = 0
    immutable_hits: dict[str, list[str]] = {}
    length_changed_ids: list[str] = []
    alphabet_bad_ids: list[str] = []
    too_short_ids: list[str] = []

    allowed_chars = set(active_contract.allowed_alphabet.upper()) if active_contract.allowed_alphabet else None
    seq_cols = active_contract.sequence_columns or before_ds.sequence_columns

    for rid in shared_ids:
        b_rec = before_idx[rid]
        a_rec = after_idx[rid]
        for col in shared_cols:
            b_val = b_rec.get(col, "")
            a_val = a_rec.get(col, "")
            if b_val != a_val:
                # For FASTA case-normalization, compare case-insensitively on immutable sequence? No,
                # record exact mutation so user sees it clearly.
                mutated_cell_count += 1
                if len(mutated_cells) < max_cell_diffs:
                    mutated_cells.append(
                        {"id": rid, "column": col, "before": b_val, "after": a_val}
                    )
                if col in active_contract.immutable_columns:
                    immutable_hits.setdefault(col, []).append(rid)

            if col in seq_cols:
                if active_contract.preserve_sequence_lengths and len(a_val) != len(b_val):
                    length_changed_ids.append(rid)
                if active_contract.min_seq_length is not None and len(a_val) < active_contract.min_seq_length:
                    too_short_ids.append(rid)
                if allowed_chars is not None and a_val:
                    bad_chars = set(a_val.upper()) - allowed_chars
                    if bad_chars:
                        alphabet_bad_ids.append(rid)

    for col, hits in immutable_hits.items():
        violations.append(
            InvariantViolation(
                rule="immutable_columns",
                severity="block",
                message=f"Immutable column '{col}' was modified in {len(hits)} record(s).",
                affected_ids=hits[:max_affected_ids],
                details={"column": col, "modified_count": len(hits)},
            )
        )

    if length_changed_ids:
        uniq = sorted(set(length_changed_ids))
        violations.append(
            InvariantViolation(
                rule="preserve_sequence_lengths",
                severity="block",
                message=f"Sequence length changed (possible truncation/trimming) in {len(uniq)} record(s).",
                affected_ids=uniq[:max_affected_ids],
                details={"affected_count": len(uniq)},
            )
        )

    if too_short_ids:
        uniq = sorted(set(too_short_ids))
        violations.append(
            InvariantViolation(
                rule="min_seq_length",
                severity="block",
                message=f"{len(uniq)} sequence(s) fell below minimum length ({active_contract.min_seq_length}).",
                affected_ids=uniq[:max_affected_ids],
            )
        )

    if alphabet_bad_ids:
        uniq = sorted(set(alphabet_bad_ids))
        violations.append(
            InvariantViolation(
                rule="allowed_alphabet",
                severity="block",
                message=f"{len(uniq)} sequence(s) contain disallowed characters outside contract alphabet.",
                affected_ids=uniq[:max_affected_ids],
            )
        )

    # 6. Numeric & categorical distribution fingerprints + NaN delta checks
    numeric_stats: dict[str, dict[str, float | int | None]] = {}
    for col in before_ds.numeric_columns:
        if col not in after_cols:
            continue
        b_stat = _column_numeric_summary(before_ds.records, col)
        a_stat = _column_numeric_summary(after_ds.records, col)
        numeric_stats[f"{col}.before"] = b_stat
        numeric_stats[f"{col}.after"] = a_stat

        new_nans = int(a_stat["nan_count"] or 0) - int(b_stat["nan_count"] or 0)
        if new_nans > active_contract.max_new_nans:
            violations.append(
                InvariantViolation(
                    rule="max_new_nans",
                    severity="block",
                    message=f"Column '{col}' gained {new_nans} new missing/NaN value(s) (limit {active_contract.max_new_nans}).",
                    details={"column": col, "new_nans": new_nans},
                )
            )

        if (
            active_contract.max_mean_shift_std is not None
            and b_stat["std"]
            and b_stat["mean"] is not None
            and a_stat["mean"] is not None
        ):
            shift_std = abs(float(a_stat["mean"]) - float(b_stat["mean"])) / float(b_stat["std"])
            if shift_std > active_contract.max_mean_shift_std:
                violations.append(
                    InvariantViolation(
                        rule="max_mean_shift_std",
                        severity="warn",
                        message=f"Column '{col}' mean shifted by {shift_std:.2f} std devs.",
                        details={"column": col, "shift_std": round(shift_std, 4)},
                    )
                )

        col_bounds = active_contract.stat_bounds.get(col)
        if col_bounds:
            a_min = a_stat["min"]
            a_max = a_stat["max"]
            a_mean = a_stat["mean"]
            b_mean = b_stat["mean"]
            a_std = a_stat["std"]
            b_std = b_stat["std"]
            null_delta = float(a_stat["null_rate"] or 0.0) - float(b_stat["null_rate"] or 0.0)

            if "min" in col_bounds and a_min is not None and float(a_min) < col_bounds["min"]:
                violations.append(
                    InvariantViolation(
                        rule="stat_bounds",
                        severity="block",
                        message=f"Column '{col}' min ({a_min}) is below bound ({col_bounds['min']}).",
                        details={"column": col, "metric": "min", "value": a_min, "bound": col_bounds["min"]},
                    )
                )
            if "max" in col_bounds and a_max is not None and float(a_max) > col_bounds["max"]:
                violations.append(
                    InvariantViolation(
                        rule="stat_bounds",
                        severity="block",
                        message=f"Column '{col}' max ({a_max}) exceeds bound ({col_bounds['max']}).",
                        details={"column": col, "metric": "max", "value": a_max, "bound": col_bounds["max"]},
                    )
                )
            if "max_null_rate_delta" in col_bounds and null_delta > col_bounds["max_null_rate_delta"]:
                violations.append(
                    InvariantViolation(
                        rule="stat_bounds",
                        severity="block",
                        message=(
                            f"Column '{col}' null_rate increased by {null_delta:.4f} "
                            f"(limit {col_bounds['max_null_rate_delta']})."
                        ),
                        details={
                            "column": col,
                            "metric": "max_null_rate_delta",
                            "value": round(null_delta, 4),
                            "bound": col_bounds["max_null_rate_delta"],
                        },
                    )
                )
            if (
                "max_mean_shift" in col_bounds
                and a_mean is not None
                and b_mean is not None
                and abs(float(a_mean) - float(b_mean)) > col_bounds["max_mean_shift"]
            ):
                shift = round(abs(float(a_mean) - float(b_mean)), 6)
                violations.append(
                    InvariantViolation(
                        rule="stat_bounds",
                        severity="block",
                        message=(
                            f"Column '{col}' mean shifted by {shift} "
                            f"(limit {col_bounds['max_mean_shift']})."
                        ),
                        details={"column": col, "metric": "max_mean_shift", "value": shift, "bound": col_bounds["max_mean_shift"]},
                    )
                )
            if (
                "max_std_ratio" in col_bounds
                and a_std is not None
                and b_std is not None
                and float(b_std) > 0
                and (float(a_std) / float(b_std)) > col_bounds["max_std_ratio"]
            ):
                ratio = round(float(a_std) / float(b_std), 4)
                violations.append(
                    InvariantViolation(
                        rule="stat_bounds",
                        severity="block",
                        message=(
                            f"Column '{col}' std ratio ({ratio}x) exceeds bound "
                            f"({col_bounds['max_std_ratio']}x)."
                        ),
                        details={"column": col, "metric": "max_std_ratio", "value": ratio, "bound": col_bounds["max_std_ratio"]},
                    )
                )

    # 7. Positive intent assertions (did the intended edit actually happen?)
    if active_contract.expected_changed_columns:
        after_idx = _index_by_id(after_ds)
        common_ids = sorted(before_ids & after_ids)
        for col in active_contract.expected_changed_columns:
            if col not in before_cols or col not in after_cols:
                continue
            changed_any = any(
                (before_idx[rid].get(col) or "") != (after_idx[rid].get(col) or "")
                for rid in common_ids
            )
            if not changed_any:
                violations.append(
                    InvariantViolation(
                        rule="expected_intent",
                        severity="block",
                        message=f"Expected column '{col}' to change, but every surviving row kept its original value.",
                        details={"column": col, "check": "expected_changed_columns"},
                    )
                )

    for col, spec in active_contract.expected_stats.items():
        a_stat = numeric_stats.get(f"{col}.after")
        if not a_stat:
            continue
        tol = float(spec.get("tol", 0.05))
        for metric in ("mean", "std", "min", "max", "median"):
            if metric not in spec:
                continue
            actual = a_stat.get(metric)
            target = float(spec[metric])
            if actual is None or abs(float(actual) - target) > tol:
                violations.append(
                    InvariantViolation(
                        rule="expected_intent",
                        severity="block",
                        message=(
                            f"Expected '{col}' {metric} to be {target} (+/- {tol}), "
                            f"but got {actual}."
                        ),
                        details={
                            "column": col,
                            "metric": metric,
                            "expected": target,
                            "actual": actual,
                            "tol": tol,
                        },
                    )
                )

    # 8. Deterministic agent-claim vs actual-diff check
    claim_contradictions = _check_claim_contradictions(
        claimed_summary,
        removed_ids,
        removed_columns,
        sorted(set(length_changed_ids)),
    )
    if claim_contradictions:
        sev = "block" if active_contract.block_on_claim_mismatch else "warn"
        for msg in claim_contradictions:
            violations.append(
                InvariantViolation(
                    rule="claim_vs_diff_contradiction",
                    severity=sev,
                    message=msg,
                )
            )

    categorical_stats: dict[str, dict[str, int]] = {}
    numeric_set = set(before_ds.numeric_columns)
    skip_cols = {before_ds.id_column, "sequence", "mutated_sequence", "prompt"}
    for col in before_ds.columns:
        if len(categorical_stats) >= 16:
            break
        if col in numeric_set or col in skip_cols or col not in after_cols:
            continue
        distinct = {
            (r.get(col) or "").strip()
            for r in before_ds.records
            if (r.get(col) or "").strip().lower() not in _MISSING_TOKENS
        }
        if 1 <= len(distinct) <= 12:
            categorical_stats[f"{col}.before"] = _column_categorical_summary(before_ds.records, col)
            categorical_stats[f"{col}.after"] = _column_categorical_summary(after_ds.records, col)

    blocking_count = sum(1 for v in violations if v.severity == "block")
    warning_count = sum(1 for v in violations if v.severity == "warn")
    passed = blocking_count == 0

    return VerificationReport(
        status="PASS" if passed else "BLOCKED",
        passed=passed,
        dataset_name=dataset_name,
        dataset_format=before_ds.format,
        id_column=before_ds.id_column,
        input_sha256=input_hash,
        output_sha256=output_hash,
        bytes_unchanged=(input_hash == output_hash),
        row_count_before=row_before,
        row_count_after=row_after,
        row_delta=row_delta,
        row_drop_pct=row_drop_pct,
        removed_ids=removed_ids,
        added_ids=added_ids,
        duplicate_ids_after=duplicate_ids_after,
        removed_columns=removed_columns,
        added_columns=added_columns,
        mutated_cells=mutated_cells,
        mutated_cell_count=mutated_cell_count,
        numeric_stats=numeric_stats,
        violations=[v.to_dict() for v in violations],
        claim_contradictions=claim_contradictions,
        unified_diff=_build_unified_diff(dataset_name, before_text, after_text),
        contract_name=active_contract.name,
        blocking_count=blocking_count,
        warning_count=warning_count,
        categorical_stats=categorical_stats,
    )
