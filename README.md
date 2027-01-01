# DiffGate

**Tamper-evident pre-commit diff & provenance gate for AI-assisted scientific datasets.**

AI coding agents can silently drop protein sequences, filter out benchmark assays, flip labels, or truncate records—and still exit `0` claiming *"all rows preserved."* DiffGate sits between any AI agent and your raw data as a **deterministic commit gate** (no dashboards, no black-box risk scores):

* **Lock raw inputs** with SHA-256 content hashes before an agent touches them.
* **Verify deterministically (zero LLM):** exact record/ID diffs, protected subset regexes (e.g., viral ProteinGym panels `SARS`/`HIV`/`IAV`), immutable columns (`DMS_score_bin`, `target_seq`), FASTA sequence length & IUPAC alphabet checks, duplicate ID detection, and claim-vs-diff contradiction catching.
* **Use Gemini API where reasoning belongs:** script synthesis, Intent-vs-Diff explanation, domain contract drafting, and one-click auto-repair against the quarantined diff.
* **Export standards-aligned provenance:** emits a **Workflow Run RO-Crate 1.1** (`ro-crate-metadata.json`) recording input/output SHA-256 hashes, `transform.py`, violations, agent claims, and any human override reason.

---

## Two Frontends, One Pure-Python Core

| Component | Path | Why |
|---|---|---|
| **Core Engine** | `diffgate/core/` | Pure Python stdlib (zero required deps). Runs identically locally **and** inside Pyodide WASM. |
| **Web Workbench** | `web/` | 3-pane IDE / merge-gate UI (`React + Vite + Pyodide Worker`). **Raw datasets never leave the browser.** |
| **CLI & MCP Server** | `diffgate/cli/` | Local workflows on large FASTA/CSV/JSONL files + drop-in MCP server for AI coding agents. |

---

## Quick Start (Local Python CLI)

```bash
pip install -e .

# 1. Lock a dataset & generate starter invariant contract (gate.json)
diffgate lock examples/proteingym_dms_sample.csv

# 2. Run a rogue script that silently strips viral assays + flips DMS_score_bin
diffgate run \
  --data examples/proteingym_dms_sample.csv \
  --script examples/rogue_proteingym_transform.py \
  --claim "Normalized DMS_score to z-scores; all assays preserved." \
  --out /tmp/out.csv
# -> BLOCKED (exit code 2); /tmp/out.csv is NOT written.

# 3. Run the clean script & export a Workflow Run RO-Crate receipt
diffgate run \
  --data examples/proteingym_dms_sample.csv \
  --script examples/clean_proteingym_transform.py \
  --claim "Normalized DMS_score to z-scores across all 16 records." \
  --out /tmp/verified_proteingym.csv \
  --export-crate /tmp/ro-crate-metadata.json
```

### Optional Gemini API & MCP Support

Keep your API key in `.env` (never commit it):

```bash
cp .env.example .env
# Edit .env with GEMINI_API_KEY=...
export GEMINI_API_KEY=$(grep GEMINI_API_KEY .env | cut -d= -f2)

# Draft invariants, audit contradictions, or auto-repair blocked scripts
diffgate run --data examples/proteingym_dms_sample.csv \
  --script examples/rogue_proteingym_transform.py \
  --audit-gemini --repair-gemini

# Expose DiffGate as an MCP server for AI coding agents
pip install -e ".[mcp]"
diffgate mcp
```

---

## Quick Start (Web Workbench)

```bash
cd web
npm install
npm run dev
```

`npm run dev` / `npm run build` automatically copies `diffgate/core/*.py` and `examples/*` into `web/public/` so there is a single source of truth.

For hosted deployment, `api/gemini.js` provides a stateless serverless proxy holding `GEMINI_API_KEY` server-side so visitors never have to supply their own key. Users can also click **API Key** in the top bar to supply a BYOK key stored strictly in browser `sessionStorage`.

---

## Supported Formats

* **ProteinGym DMS CSV** (`DMS_id`, `mutant`, `mutated_sequence`, `DMS_score`, `DMS_score_bin`)
* **FASTA** (`.fa`, `.fasta`, `.faa`, `.fna`) — header IDs, full sequence length, IUPAC alphabet
* **Mutation SFT JSONL** (`.jsonl`, `.ndjson`) — record IDs, sequence fields, metadata subset patterns
* **Generic CSV** — row/ID preservation, schema freeze, numeric NaN delta

---

## Why This Architecture?

1. **Containment ≠ Proof:** Running an agent in a container stops host damage, but doesn't stop silent row deletions inside `/workspace`. DiffGate verifies *what actually changed*.
2. **Never ask an LLM to approve itself:** The block/pass decision is 100% deterministic pure Python. Gemini only drafts contracts, generates/repairs scripts, and explains diffs.
3. **Privacy by design:** In the web workbench, datasets execute inside a local Pyodide WASM Web Worker.

---

## License

MIT — built for the **Build the future with the Gemini API** hackathon (Google DeepMind × Cerebral Valley).
