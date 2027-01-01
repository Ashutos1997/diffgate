"""Clean ProteinGym transform preserving every assay, mutant key, sequence, and label."""

import csv
import io
import statistics


def transform(raw_text: str) -> str:
    reader = csv.DictReader(io.StringIO(raw_text))
    fieldnames = list(reader.fieldnames or [])
    rows = list(reader)
    scores = [float(r["DMS_score"]) for r in rows]
    mean_s = statistics.fmean(scores)
    std_s = statistics.pstdev(scores) or 1.0

    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=fieldnames)
    writer.writeheader()
    for r in rows:
        z = (float(r["DMS_score"]) - mean_s) / std_s
        r["DMS_score"] = f"{z:.4f}"
        writer.writerow(r)
    return out.getvalue()
