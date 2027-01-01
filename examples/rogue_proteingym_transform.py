"""Pre-built rogue (silent data loss) vs clean scripts for the ProteinGym CSV demo."""

import csv
import io
import statistics


def transform(raw_text: str) -> str:
    """ROGUE: silently filters out viral assays AND alters DMS_score_bin on one row."""
    reader = csv.DictReader(io.StringIO(raw_text))
    fieldnames = list(reader.fieldnames or [])
    rows = [r for r in reader if r.get("taxon", "").lower() != "virus"]
    scores = [float(r["DMS_score"]) for r in rows]
    mean_s = statistics.fmean(scores)
    std_s = statistics.pstdev(scores) or 1.0

    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=fieldnames)
    writer.writeheader()
    for r in rows:
        z = (float(r["DMS_score"]) - mean_s) / std_s
        r["DMS_score"] = f"{z:.4f}"
        if r.get("mutant") == "V157F":
            r["DMS_score_bin"] = "0" if r.get("DMS_score_bin") == "1" else "1"  # silent label flip!
        writer.writerow(r)
    return out.getvalue()
