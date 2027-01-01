"""Pure-stdlib parsers for ProteinGym DMS CSV, FASTA, SFT JSONL, and generic CSV."""

from __future__ import annotations

import csv
from dataclasses import dataclass, field
import io
import json
from typing import Any, Literal

DatasetFormat = Literal["proteingym_csv", "fasta", "sft_jsonl", "csv"]

_PROTEINGYM_MARKERS = {
    "dms_id",
    "mutant",
    "mutated_sequence",
    "dms_score",
    "dms_score_bin",
    "target_seq",
}

_ID_CANDIDATES = (
    "id",
    "record_id",
    "dms_id",
    "DMS_id",
    "sample_id",
    "seq_id",
    "assay_id",
    "mutant",
)

_SEQ_CANDIDATES = (
    "mutated_sequence",
    "sequence",
    "protein_sequence",
    "target_seq",
    "seq",
)


@dataclass
class ParsedDataset:
    format: DatasetFormat
    name: str
    raw_text: str
    columns: list[str]
    id_column: str
    sequence_columns: list[str]
    records: list[dict[str, str]]
    numeric_columns: list[str] = field(default_factory=list)
    parse_warnings: list[str] = field(default_factory=list)

    @property
    def record_count(self) -> int:
        return len(self.records)

    def id_counts(self) -> dict[str, int]:
        counts: dict[str, int] = {}
        for rec in self.records:
            rid = rec.get(self.id_column, "")
            counts[rid] = counts.get(rid, 0) + 1
        return counts

    def summary_for_llm(self, sample_rows: int = 5) -> dict[str, Any]:
        """Minimal privacy-respecting schema summary for Gemini API prompts."""
        return {
            "name": self.name,
            "format": self.format,
            "record_count": self.record_count,
            "columns": self.columns,
            "id_column": self.id_column,
            "sequence_columns": self.sequence_columns,
            "numeric_columns": self.numeric_columns,
            "sample_rows": self.records[:sample_rows],
        }


def _detect_delimiter(name: str, raw_text: str) -> str:
    if name.lower().endswith(".tsv"):
        return "\t"
    first_line = next((ln for ln in raw_text.splitlines() if ln.strip()), "")
    if first_line.count("\t") > first_line.count(","):
        return "\t"
    return ","


def detect_format(name: str, raw_text: str) -> DatasetFormat:
    lower_name = name.lower()
    stripped = raw_text.lstrip()

    if lower_name.endswith((".fa", ".fasta", ".faa", ".fna")) or stripped.startswith(">"):
        return "fasta"

    if lower_name.endswith((".jsonl", ".ndjson")):
        return "sft_jsonl"

    if stripped.startswith("{"):
        lines = [ln.strip() for ln in stripped.splitlines() if ln.strip()]
        if lines:
            try:
                json.loads(lines[0])
                return "sft_jsonl"
            except json.JSONDecodeError:
                pass

    # Inspect CSV/TSV header for ProteinGym DMS columns
    delim = _detect_delimiter(name, raw_text)
    reader = csv.reader(io.StringIO(raw_text), delimiter=delim)
    header = next(reader, [])
    lower_cols = {c.strip().lower() for c in header}
    if len(lower_cols & _PROTEINGYM_MARKERS) >= 2:
        return "proteingym_csv"
    return "csv"


def _infer_numeric_columns(columns: list[str], records: list[dict[str, str]]) -> list[str]:
    numeric: list[str] = []
    if not records:
        return numeric
    for col in columns:
        seen = 0
        parsed = 0
        for rec in records:
            val = (rec.get(col) or "").strip()
            if val == "" or val.lower() in {"na", "nan", "null", "none"}:
                continue
            seen += 1
            try:
                float(val)
                parsed += 1
            except ValueError:
                break
        if seen > 0 and parsed == seen:
            numeric.append(col)
    return numeric


def _choose_id_column(fmt: DatasetFormat, columns: list[str], records: list[dict[str, str]]) -> str:
    if fmt == "fasta":
        return "id"

    if fmt == "proteingym_csv":
        if "DMS_id" in columns and "mutant" in columns:
            # Composite key created during parsing for exact mutant-level tracking
            return "__record_key"
        for col in ("mutant", "DMS_id"):
            if col in columns:
                return col

    for cand in _ID_CANDIDATES:
        if cand in columns:
            return cand

    # Fallback: first column with mostly unique non-empty values
    if columns and records:
        best_col = columns[0]
        best_unique = -1
        for col in columns:
            vals = [r.get(col, "") for r in records if r.get(col, "") != ""]
            uniq = len(set(vals))
            if uniq > best_unique:
                best_unique = uniq
                best_col = col
        return best_col
    return columns[0] if columns else "id"


def parse_fasta(name: str, raw_text: str) -> ParsedDataset:
    records: list[dict[str, str]] = []
    warnings: list[str] = []
    current_id: str | None = None
    current_desc = ""
    seq_parts: list[str] = []

    def _flush() -> None:
        if current_id is None:
            return
        seq = "".join(seq_parts)
        records.append(
            {
                "id": current_id,
                "description": current_desc,
                "sequence": seq,
                "length": str(len(seq)),
            }
        )

    for line_no, raw_line in enumerate(raw_text.splitlines(), start=1):
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith(">"):
            _flush()
            header = line[1:].strip()
            parts = header.split(None, 1)
            current_id = parts[0] if parts else f"unnamed_line_{line_no}"
            current_desc = parts[1] if len(parts) > 1 else ""
            seq_parts = []
        else:
            if current_id is None:
                warnings.append(f"Line {line_no}: sequence data appeared before first FASTA header.")
                current_id = f"unnamed_line_{line_no}"
                current_desc = ""
            seq_parts.append(line.replace(" ", ""))

    _flush()
    columns = ["id", "description", "sequence", "length"]
    return ParsedDataset(
        format="fasta",
        name=name,
        raw_text=raw_text,
        columns=columns,
        id_column="id",
        sequence_columns=["sequence"],
        records=records,
        numeric_columns=["length"],
        parse_warnings=warnings,
    )


def parse_csv_dataset(name: str, raw_text: str, fmt: DatasetFormat) -> ParsedDataset:
    warnings: list[str] = []
    delim = _detect_delimiter(name, raw_text)
    reader = csv.DictReader(io.StringIO(raw_text), delimiter=delim)
    columns = list(reader.fieldnames or [])
    records: list[dict[str, str]] = []

    for row_idx, row in enumerate(reader, start=1):
        clean: dict[str, str] = {}
        for col in columns:
            val = row.get(col)
            clean[col] = "" if val is None else str(val)
        if None in row and row[None]:
            warnings.append(f"Row {row_idx}: extra unheadered columns detected.")
        records.append(clean)

    id_col = _choose_id_column(fmt, columns, records)
    if id_col == "__record_key":
        for rec in records:
            rec["__record_key"] = f"{rec.get('DMS_id', '')}::{rec.get('mutant', '')}"
        columns = ["__record_key", *columns]

    seq_cols = [c for c in columns if c in _SEQ_CANDIDATES or "sequence" in c.lower()]
    num_cols = _infer_numeric_columns(
        [c for c in columns if c != "__record_key"],
        records,
    )
    return ParsedDataset(
        format=fmt,
        name=name,
        raw_text=raw_text,
        columns=columns,
        id_column=id_col,
        sequence_columns=seq_cols,
        records=records,
        numeric_columns=num_cols,
        parse_warnings=warnings,
    )


def parse_jsonl_dataset(name: str, raw_text: str) -> ParsedDataset:
    warnings: list[str] = []
    records: list[dict[str, str]] = []
    col_order: list[str] = []
    col_seen: set[str] = set()

    for line_no, raw_line in enumerate(raw_text.splitlines(), start=1):
        line = raw_line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError as exc:
            warnings.append(f"Line {line_no}: invalid JSON ({exc.msg}).")
            continue
        if not isinstance(obj, dict):
            warnings.append(f"Line {line_no}: expected JSON object.")
            continue
        rec: dict[str, str] = {}
        for k, v in obj.items():
            if k not in col_seen:
                col_seen.add(k)
                col_order.append(k)
            if v is None:
                rec[k] = ""
            elif isinstance(v, (dict, list)):
                rec[k] = json.dumps(v, sort_keys=True)
            else:
                rec[k] = str(v)
        records.append(rec)

    if not col_order:
        col_order = ["id"]

    id_col = _choose_id_column("sft_jsonl", col_order, records)
    # If JSONL has no unique identifier column, use deterministic line index fallback?
    # Only if none of the known candidates exist.
    if id_col not in _ID_CANDIDATES and records:
        vals = [r.get(id_col, "") for r in records]
        if len(set(vals)) < len(records) * 0.5:
            for i, rec in enumerate(records, start=1):
                rec["__row_id"] = f"row_{i}"
            col_order = ["__row_id", *col_order]
            id_col = "__row_id"

    seq_cols = [
        c
        for c in col_order
        if c in _SEQ_CANDIDATES or "sequence" in c.lower() or c == "aa_seq"
    ]
    num_cols = _infer_numeric_columns(
        [c for c in col_order if c != "__row_id"],
        records,
    )
    return ParsedDataset(
        format="sft_jsonl",
        name=name,
        raw_text=raw_text,
        columns=col_order,
        id_column=id_col,
        sequence_columns=seq_cols,
        records=records,
        numeric_columns=num_cols,
        parse_warnings=warnings,
    )


def parse_dataset(
    name: str,
    raw_text: str,
    fmt: DatasetFormat | None = None,
) -> ParsedDataset:
    resolved_fmt = fmt or detect_format(name, raw_text)
    if resolved_fmt == "fasta":
        return parse_fasta(name, raw_text)
    if resolved_fmt == "sft_jsonl":
        return parse_jsonl_dataset(name, raw_text)
    return parse_csv_dataset(name, raw_text, resolved_fmt)
