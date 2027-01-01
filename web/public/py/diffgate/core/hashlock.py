"""SHA-256 content locking and tamper verification for raw scientific datasets."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
from typing import Any


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_text(text: str) -> str:
    return sha256_bytes(text.encode("utf-8"))


def sha256_file(path: str | Path) -> str:
    h = hashlib.sha256()
    with Path(path).open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


@dataclass
class LockManifest:
    dataset_name: str
    sha256: str
    size_bytes: int
    locked_at: str
    dataset_format: str
    record_count: int
    id_column: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    def to_json(self, indent: int = 2) -> str:
        return json.dumps(self.to_dict(), indent=indent, sort_keys=True)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "LockManifest":
        return cls(
            dataset_name=str(data["dataset_name"]),
            sha256=str(data["sha256"]),
            size_bytes=int(data["size_bytes"]),
            locked_at=str(data["locked_at"]),
            dataset_format=str(data["dataset_format"]),
            record_count=int(data["record_count"]),
            id_column=str(data["id_column"]),
        )


def create_lock(
    dataset_name: str,
    raw_text: str,
    dataset_format: str,
    record_count: int,
    id_column: str,
    timestamp: str | None = None,
) -> LockManifest:
    raw_bytes = raw_text.encode("utf-8")
    locked_at = timestamp or datetime.now(timezone.utc).isoformat()
    return LockManifest(
        dataset_name=dataset_name,
        sha256=sha256_bytes(raw_bytes),
        size_bytes=len(raw_bytes),
        locked_at=locked_at,
        dataset_format=dataset_format,
        record_count=record_count,
        id_column=id_column,
    )


def verify_lock(manifest: LockManifest, current_text: str) -> dict[str, Any]:
    current_hash = sha256_text(current_text)
    matched = current_hash == manifest.sha256
    return {
        "matched": matched,
        "expected_sha256": manifest.sha256,
        "actual_sha256": current_hash,
        "dataset_name": manifest.dataset_name,
    }
