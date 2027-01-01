"""Core pure-Python stdlib engine for DiffGate.

All modules under diffgate.core avoid third-party dependencies so the exact
same verification logic runs both locally (CLI / MCP server) and inside a
browser Pyodide WASM sandbox.
"""

from .hashlock import LockManifest, create_lock, sha256_bytes, sha256_file, sha256_text, verify_lock
from .invariants import GateContract, InvariantViolation, default_contract_for
from .parsers import DatasetFormat, ParsedDataset, detect_format, parse_dataset
from .rocrate import build_rocrate_metadata
from .verifier import VerificationReport, verify_transform

__all__ = [
    "DatasetFormat",
    "GateContract",
    "InvariantViolation",
    "LockManifest",
    "ParsedDataset",
    "VerificationReport",
    "build_rocrate_metadata",
    "create_lock",
    "default_contract_for",
    "detect_format",
    "parse_dataset",
    "sha256_bytes",
    "sha256_file",
    "sha256_text",
    "verify_lock",
    "verify_transform",
]
