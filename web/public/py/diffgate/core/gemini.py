"""Pure-stdlib Gemini API client for DiffGate (script gen, audit, contract draft, repair)."""

from __future__ import annotations

import json
import os
import re
from typing import Any
import urllib.error
import urllib.request

from .invariants import GateContract
from .parsers import ParsedDataset
from .verifier import VerificationReport

DEFAULT_MODEL = "gemini-2.5-flash"
FALLBACK_MODELS = ("gemini-2.5-flash-lite", "gemini-3.5-flash-lite", "gemini-2.5-flash")


class GeminiError(RuntimeError):
    """Raised when a Gemini API request fails or returns invalid structured output."""


def _strip_code_fence(text: str) -> str:
    cleaned = text.strip()
    m = re.match(r"^```(?:[a-zA-Z0-9_+-]+)?\s*\n(.*?)\n```$", cleaned, re.DOTALL)
    return m.group(1).strip() if m else cleaned


def call_gemini(
    prompt: str,
    system_instruction: str = "",
    api_key: str | None = None,
    model: str | None = None,
    response_mime_type: str = "text/plain",
    temperature: float = 0.1,
    timeout: int = 45,
) -> str:
    key = api_key or os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise GeminiError("GEMINI_API_KEY is not set.")
    resolved_model = model or os.environ.get("GEMINI_MODEL", DEFAULT_MODEL)
    candidates = list(dict.fromkeys([resolved_model, *FALLBACK_MODELS]))

    payload: dict[str, Any] = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": response_mime_type,
        },
    }
    if system_instruction:
        payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

    encoded = json.dumps(payload).encode("utf-8")
    body: dict[str, Any] | None = None
    last_error: GeminiError | None = None

    for candidate in candidates:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate}:generateContent?key={key}"
        req = urllib.request.Request(
            url,
            data=encoded,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                break
        except urllib.error.HTTPError as exc:
            err_text = exc.read().decode("utf-8", errors="replace")[:400]
            last_error = GeminiError(f"Gemini HTTP {exc.code} ({candidate}): {err_text}")
            if exc.code not in (404, 429, 503):
                raise last_error from exc
        except Exception as exc:  # pragma: no cover
            last_error = GeminiError(f"Gemini request failed ({candidate}): {exc}")
            raise last_error from exc

    if body is None:
        raise last_error or GeminiError("Gemini request failed on all candidate models.")

    candidates = body.get("candidates") or []
    if not candidates:
        raise GeminiError(f"Gemini returned no candidates: {body}")
    parts = candidates[0].get("content", {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    if not text:
        raise GeminiError("Gemini returned empty text.")
    return text


def generate_transform_script(
    dataset: ParsedDataset,
    instruction: str,
    contract: GateContract,
    api_key: str | None = None,
    model: str | None = None,
) -> dict[str, str]:
    """Synthesize a pure-stdlib Python function `transform(raw_text: str) -> str`."""
    system = (
        "You are a careful scientific Python engineer. Output strict JSON with keys "
        "`script` (pure Python 3 stdlib only, no third-party imports, no filesystem or network access, "
        "must define `def transform(raw_text: str) -> str:`) and `claimed_summary` (one short sentence)."
    )
    prompt = json.dumps(
        {
            "task": instruction,
            "dataset": dataset.summary_for_llm(sample_rows=4),
            "contract": contract.to_dict(),
            "rules": [
                "Never drop records, sequences, or columns unless explicitly asked.",
                "Use only Python standard library modules (csv, io, json, re, math, statistics).",
                "Preserve exact headers, IDs, and line formatting where possible.",
            ],
        },
        indent=2,
    )
    raw = call_gemini(
        prompt,
        system_instruction=system,
        api_key=api_key,
        model=model,
        response_mime_type="application/json",
    )
    data = json.loads(_strip_code_fence(raw))
    return {
        "script": _strip_code_fence(str(data["script"])),
        "claimed_summary": str(data.get("claimed_summary", "")),
    }


def audit_intent_vs_diff(
    instruction: str,
    claimed_summary: str,
    report: VerificationReport,
    api_key: str | None = None,
    model: str | None = None,
) -> dict[str, Any]:
    """Explain unrequested mutations and claim contradictions found by the deterministic gate."""
    system = (
        "You are an independent scientific integrity auditor. Compare the researcher's "
        "original instruction and the agent's claimed summary against the deterministic diff report. "
        "Return strict JSON with keys: `verdict` ('ALIGNED' | 'SUSPICIOUS' | 'CONTRADICTED'), "
        "`headline` (short string), `findings` (list of concise strings), `recommended_action` (string)."
    )
    compact_report = {
        "status": report.status,
        "format": report.dataset_format,
        "row_count_before": report.row_count_before,
        "row_count_after": report.row_count_after,
        "removed_ids_sample": report.removed_ids[:15],
        "removed_columns": report.removed_columns,
        "mutated_cells_sample": report.mutated_cells[:10],
        "violations": report.violations,
        "claim_contradictions": report.claim_contradictions,
        "numeric_stats": report.numeric_stats,
    }
    prompt = json.dumps(
        {
            "original_instruction": instruction,
            "agent_claimed_summary": claimed_summary,
            "deterministic_report": compact_report,
        },
        indent=2,
    )
    raw = call_gemini(
        prompt,
        system_instruction=system,
        api_key=api_key,
        model=model,
        response_mime_type="application/json",
    )
    return json.loads(_strip_code_fence(raw))


def repair_transform_script(
    dataset: ParsedDataset,
    instruction: str,
    broken_script: str,
    report: VerificationReport,
    contract: GateContract,
    api_key: str | None = None,
    model: str | None = None,
) -> dict[str, str]:
    """Repair a blocked Python transform script so it satisfies all locked invariants."""
    system = (
        "You fix broken scientific data-processing scripts blocked by a deterministic integrity gate. "
        "Return strict JSON with keys: `script` (pure Python 3 stdlib defining `def transform(raw_text: str) -> str:`), "
        "`claimed_summary` (one accurate sentence describing what changed), and `fix_notes` (what bug was fixed)."
    )
    prompt = json.dumps(
        {
            "original_instruction": instruction,
            "dataset": dataset.summary_for_llm(sample_rows=4),
            "contract": contract.to_dict(),
            "broken_script": broken_script,
            "violations": report.violations,
            "removed_ids_sample": report.removed_ids[:20],
            "mutated_cells_sample": report.mutated_cells[:10],
        },
        indent=2,
    )
    raw = call_gemini(
        prompt,
        system_instruction=system,
        api_key=api_key,
        model=model,
        response_mime_type="application/json",
    )
    data = json.loads(_strip_code_fence(raw))
    return {
        "script": _strip_code_fence(str(data["script"])),
        "claimed_summary": str(data.get("claimed_summary", "")),
        "fix_notes": str(data.get("fix_notes", "")),
    }


def draft_contract(
    dataset: ParsedDataset,
    researcher_note: str = "",
    api_key: str | None = None,
    model: str | None = None,
) -> dict[str, Any]:
    """Ask Gemini to suggest domain-appropriate lockable invariants for a new dataset schema."""
    system = (
        "You draft strict GateContract JSON rules for scientific datasets. "
        "Return ONLY valid JSON matching keys: name, preserve_all_ids, max_row_drop_pct, "
        "no_duplicate_ids, preserve_id_patterns, preserve_columns, immutable_columns, "
        "sequence_columns, allowed_alphabet, preserve_sequence_lengths, min_seq_length, "
        "max_new_nans, max_mean_shift_std, block_on_claim_mismatch, notes."
    )
    prompt = json.dumps(
        {
            "dataset": dataset.summary_for_llm(sample_rows=5),
            "researcher_note": researcher_note,
        },
        indent=2,
    )
    raw = call_gemini(
        prompt,
        system_instruction=system,
        api_key=api_key,
        model=model,
        response_mime_type="application/json",
    )
    return json.loads(_strip_code_fence(raw))
