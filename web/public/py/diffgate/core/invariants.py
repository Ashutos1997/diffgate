"""Declarative invariant contracts (gate rules) for scientific dataset verification."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
import json
from typing import Any, Literal

from .parsers import ParsedDataset

AA_ALPHABET = "ACDEFGHIKLMNPQRSTVWYBXZJUO*"
DEFAULT_VIRAL_PATTERNS = [r"SARS", r"HIV", r"FLU", r"IAV", r"RSV", r"HCV", r"EBOV", r"COV"]


@dataclass
class InvariantViolation:
    rule: str
    severity: Literal["block", "warn"]
    message: str
    affected_ids: list[str] = field(default_factory=list)
    details: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class GateContract:
    """Lockable data-integrity contract evaluated deterministically on every run."""

    name: str = "default-science-contract"
    preserve_all_ids: bool = True
    max_row_drop_pct: float = 0.0
    no_duplicate_ids: bool = True
    preserve_id_patterns: list[str] = field(default_factory=list)
    preserve_columns: list[str] = field(default_factory=list)
    immutable_columns: list[str] = field(default_factory=list)
    sequence_columns: list[str] = field(default_factory=list)
    allowed_alphabet: str = ""
    preserve_sequence_lengths: bool = False
    min_seq_length: int | None = None
    max_new_nans: int = 0
    max_mean_shift_std: float | None = None  # warn if |delta_mean| > k * input_std
    stat_bounds: dict[str, dict[str, float]] = field(default_factory=dict)  # per-col min/max/max_null_rate_delta/max_mean_shift/max_std_ratio
    expected_changed_columns: list[str] = field(default_factory=list)  # positive assertion: col must actually change
    expected_stats: dict[str, dict[str, float]] = field(default_factory=dict)  # e.g. {"DMS_score": {"mean": 0.0, "std": 1.0, "tol": 0.05}}
    block_on_claim_mismatch: bool = True
    notes: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    def to_json(self, indent: int = 2) -> str:
        return json.dumps(self.to_dict(), indent=indent)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "GateContract":
        return cls(
            name=str(data.get("name", "custom-contract")),
            preserve_all_ids=bool(data.get("preserve_all_ids", True)),
            max_row_drop_pct=float(data.get("max_row_drop_pct", 0.0)),
            no_duplicate_ids=bool(data.get("no_duplicate_ids", True)),
            preserve_id_patterns=list(data.get("preserve_id_patterns", [])),
            preserve_columns=list(data.get("preserve_columns", [])),
            immutable_columns=list(data.get("immutable_columns", [])),
            sequence_columns=list(data.get("sequence_columns", [])),
            allowed_alphabet=str(data.get("allowed_alphabet", "")),
            preserve_sequence_lengths=bool(data.get("preserve_sequence_lengths", False)),
            min_seq_length=(
                int(data["min_seq_length"]) if data.get("min_seq_length") is not None else None
            ),
            max_new_nans=int(data.get("max_new_nans", 0)),
            max_mean_shift_std=(
                float(data["max_mean_shift_std"])
                if data.get("max_mean_shift_std") is not None
                else None
            ),
            stat_bounds={
                str(col): {str(k): float(v) for k, v in bounds.items() if v is not None}
                for col, bounds in (data.get("stat_bounds") or {}).items()
                if isinstance(bounds, dict)
            },
            expected_changed_columns=list(data.get("expected_changed_columns", [])),
            expected_stats={
                str(col): {str(k): float(v) for k, v in spec.items() if v is not None}
                for col, spec in (data.get("expected_stats") or {}).items()
                if isinstance(spec, dict)
            },
            block_on_claim_mismatch=bool(data.get("block_on_claim_mismatch", True)),
            notes=str(data.get("notes", "")),
        )

    @classmethod
    def from_json(cls, raw_json: str) -> "GateContract":
        return cls.from_dict(json.loads(raw_json))


def default_contract_for(dataset: ParsedDataset) -> GateContract:
    """Build sensible, strict domain defaults based on detected scientific format."""
    preserved_cols = [c for c in dataset.columns if not c.startswith("__")]

    if dataset.format == "proteingym_csv":
        immutable = [c for c in ("DMS_id", "mutant", "mutated_sequence", "DMS_score_bin", "target_seq") if c in dataset.columns]
        return GateContract(
            name=f"{dataset.name}-proteingym-lock",
            preserve_all_ids=True,
            max_row_drop_pct=0.0,
            no_duplicate_ids=True,
            preserve_id_patterns=list(DEFAULT_VIRAL_PATTERNS),
            preserve_columns=preserved_cols,
            immutable_columns=immutable,
            sequence_columns=list(dataset.sequence_columns),
            allowed_alphabet=AA_ALPHABET,
            preserve_sequence_lengths=True,
            max_new_nans=0,
            notes="Protects ProteinGym DMS assays (including viral panels), mutant keys, sequences, and binary cutoffs.",
        )

    if dataset.format == "fasta":
        return GateContract(
            name=f"{dataset.name}-fasta-lock",
            preserve_all_ids=True,
            max_row_drop_pct=0.0,
            no_duplicate_ids=True,
            preserve_columns=preserved_cols,
            immutable_columns=[],
            sequence_columns=["sequence"],
            allowed_alphabet=AA_ALPHABET,
            preserve_sequence_lengths=True,
            min_seq_length=1,
            max_new_nans=0,
            notes="Protects every FASTA sequence header, full sequence length, and IUPAC amino acid alphabet.",
        )

    if dataset.format == "sft_jsonl":
        immutable = [c for c in ("sequence", "protein_sequence", "target", "label", "DMS_id") if c in dataset.columns]
        return GateContract(
            name=f"{dataset.name}-sft-jsonl-lock",
            preserve_all_ids=True,
            max_row_drop_pct=0.0,
            no_duplicate_ids=True,
            preserve_id_patterns=list(DEFAULT_VIRAL_PATTERNS),
            preserve_columns=preserved_cols,
            immutable_columns=immutable,
            sequence_columns=list(dataset.sequence_columns),
            allowed_alphabet=AA_ALPHABET if dataset.sequence_columns else "",
            preserve_sequence_lengths=bool(dataset.sequence_columns),
            max_new_nans=0,
            notes="Protects SFT training records against silent sequence omission, truncation, or label alteration.",
        )

    return GateContract(
        name=f"{dataset.name}-csv-lock",
        preserve_all_ids=True,
        max_row_drop_pct=0.0,
        no_duplicate_ids=True,
        preserve_columns=preserved_cols,
        immutable_columns=[],
        sequence_columns=list(dataset.sequence_columns),
        max_new_nans=0,
        notes="Generic tabular integrity contract preserving all record IDs and schema columns.",
    )
