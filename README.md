<h1>
  <img src="./web/public/favicon.svg" alt="DiffGate Linked Hex Gate logo" width="38" align="absmiddle" />
  &nbsp;DiffGate
</h1>

### Pre-commit check for datasets when AI agents edit your files.

- **Why you need it:** An AI coding agent can write a script that exits `0` and claims *"all rows preserved"* while quietly dropping rows, duplicating IDs, truncating sequences, or flipping labels. DiffGate catches it and blocks the write before it hits disk. *(Inspired by real reports such as the Dec 2026 Stanford Proteo-R2 incident, where protein sequences were silently removed from mutation SFT data without an error, described by Anthropic as unintended "bad generalisation".)*
- **Who it's for:** Researchers and engineers letting AI coding agents (Claude Code, Codex, Cursor) edit CSV, TSV, FASTA, or JSONL files. *(If you write and check every data script by hand, you probably don't need it.)*
- **How it runs:** Pure-Python CLI and MCP server (plus a zero-install browser sandbox) that auto-generates default checks from your input file, runs `transform.py` locally with SHA-256 locking and no LLM in the verdict, uses Gemini for script drafting, read-only diagnosis, and repair patches, and exports an RO-Crate 1.1 receipt with before/after stats.

**Live Sandbox:** [diffgate-sci.vercel.app](https://diffgate-sci.vercel.app/) · **Demo (1:36):** [YouTube](https://www.youtube.com/watch?v=5thfo89ZQTg) · **Repo:** [Ashutos1997/diffgate](https://github.com/Ashutos1997/diffgate)  
Built for the **Google DeepMind × Cerebral Valley: Build the future with the Gemini API** hackathon  
Deadline **Jan 10, 2027** · MIT License · Design: Paper (DS v2.4)

<p align="left">
  <img src="./assets/tools/gemini.svg" alt="Gemini API" height="32" />&nbsp;
  <img src="./assets/tools/pyodide.svg" alt="Pyodide WASM" height="32" />&nbsp;
  <img src="./assets/tools/paper.svg" alt="Paper" height="32" />&nbsp;
  <img src="./assets/tools/antigravity.svg" alt="Antigravity" height="32" />&nbsp;
  <img src="./assets/tools/mobbin.svg" alt="Mobbin MCP for research" height="32" />&nbsp;
  <img src="./assets/tools/rive.svg" alt="Rive" height="32" />&nbsp;
  <img src="./assets/tools/github.svg" alt="GitHub" height="32" />
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#try-it-in-15-seconds">Built-in demos</a> ·
  <a href="#gemini--deterministic-split">Gemini + Python</a> ·
  <a href="#cli--mcp-server">CLI &amp; MCP</a> ·
  <a href="#design-system--research">Design</a> ·
  <a href="#trust-ledger--honest-limits">Trust &amp; limits</a> ·
  <a href="#local-setup">Setup</a>
</p>

---

## At a Glance

| Track / Constraint | AI & Sandbox Stack | Supported Formats | Web Footprint |
|---|---|---|---|
| **Science and discovery** · Gemini API Hackathon | **Gemini API** (`gemini-3.5-flash-lite` + fast fallbacks) · **Pyodide WASM** · **RO-Crate 1.1** | **ProteinGym DMS CSV** · **TSV** · **FASTA** · **Mutation SFT JSONL** | **`81.99 KB`** JS gz · **`8.67 KB`** CSS gz · `4.21 KB` worker |

---

## Try It in 15 Seconds

Open the **[live sandbox](https://diffgate-sci.vercel.app/)** (zero install, no login) or run it locally (`http://localhost:5173/`). It **auto-runs the ProteinGym Rogue demo** on load so you see a real silent failure caught within seconds.

| Demo Dataset | Hidden Bug Caught (Exit Code `0`!) | What DiffGate Surfaces |
|---|---|---|
| **ProteinGym DMS CSV** *(default, real ProteinGym + UniProtKB)* | Silently drops 6 viral assays (`SARS`, `HIV`, `IAV`) & flips `DMS_score_bin` on `TP53_HUMAN_2018::V157F` | `Blocked` (`16 → 10`), grouped `SARS -2 / HIV -2 / IAV -2` chips, struck-through `Claimed summary` |
| **Protein Panel (FASTA)** *(real UniProtKB/Swiss-Prot)* | Drops a viral motif sequence & silently truncates sequences past 65 aa | Sequence length mismatch, missing ID, claim contradiction |
| **Mutation SFT (JSONL)** *(real UniProtKB/Swiss-Prot)* | Omits viral training records while claiming *"no records dropped"* | Removed record IDs, subset loss, IUPAC alphabet validation |

Or drag & drop any local **`.csv`**, **`.tsv`**, **`.fasta`**, or **`.jsonl`** file onto the left rail: **raw bytes stay strictly inside browser memory**. Data provenance & licenses are documented in [`examples/SOURCES.md`](./examples/SOURCES.md).

---

## How It Works

![DiffGate: How DiffGate Works (5-Step UX Flow, DS v2.4)](./assets/ux-flow.jpg)
<sub>5-step pre-commit gate (`Load dataset` → `Set protections` → `Prepare transform.py` → `Run in sandbox` → `Verify & diff`). Every AI-generated or repaired script always re-enters the deterministic pure-Python gate before export can unlock.</sub>

- **Containment ≠ proof:** Running an agent in a container protects your host OS, not the integrity of your scientific dataset inside `/workspace`.
- **Never ask an LLM to approve itself:** Python decides `Blocked` vs. `Verified`. Gemini only proposes scripts, explains diffs read-only, or drafts repair patches, and every repair **always re-runs through the deterministic verifier**.

---

## Desktop UI

| 01 · Entry & Locked Contract | 02 · Edit, Loading & Explain |
|:---|:---|
| ![01 · Entry & Locked Contract](./assets/01-entry-locked-v2.jpg) | ![02 · Edit, Loading & Explain](./assets/02-edit-loading-explain-v2.jpg) |
| **03 · BLOCKED · Checks** | **04 · BLOCKED · Redline Diff** |
| ![03 · BLOCKED · Checks](./assets/03-blocked-checks-v2.jpg) | ![04 · BLOCKED · Redline Diff](./assets/04-blocked-redline-diff-v2.jpg) |

**05 · PASS & RO-Crate Receipt**

![05 · PASS & RO-Crate Receipt](./assets/05-pass-rocrate-v2.jpg)

---

## Gemini + Deterministic Split

| Capability | Owner | Behavior |
|---|---|---|
| **Record IDs, subset regexes, seq lengths, locked columns** | **Pure Python** (`diffgate/core/`) | 100% deterministic, zero LLM, identical in CLI & Pyodide WASM |
| **Claim-vs-diff contradiction check** | **Pure Python** (`diffgate/core/`) | Compares agent's claimed summary against actual byte/row deltas |
| **`Generate script with Gemini`** | **Gemini API** (`gemini-3.5-flash-lite`) | Synthesizes stdlib-only `transform(raw_text) -> str` from schema + prompt |
| **`Explain with Gemini (read-only)`** | **Gemini API** (`gemini-3.5-flash-lite`) | Explains *why* the script failed (`verdict unchanged`, cannot unlock export) |
| **`Fix & re-run`** | **Gemini API → Pyodide → Gate** | Drafts a patch, auto-re-runs in browser WASM, re-verifies every rule |

- **Server-side proxy (`api/gemini.js`):** Keeps `GEMINI_API_KEY` off the client with rate limiting (`20 req/min/IP`), optional key rotation (`GEMINI_API_KEY`..`_9`), and fast model fallback (`gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-flash-lite-latest`).
- **Optional BYOK:** Visitors can click **API key** in the top bar to supply a personal key stored strictly in `sessionStorage`.

---

## Trust Ledger & Honest Limits

| Mode | What DiffGate Does |
|---|---|
| **● Always** | Locks raw input with SHA-256, executes `transform.py` locally in Pyodide WASM, and runs zero-LLM deterministic checks. |
| **◐ When you approve** | Calls Gemini to generate, explain, or patch scripts; signs a human override (`approver` + required justification) permanently into the RO-Crate receipt. |
| **◌ Never** | Uploads raw datasets from the web workbench, lets Gemini override a `Blocked` verdict, or silently exports a file with blocking violations. |

- **Live verification status (Day 3, Jan 3, 2027):** All **3 live Gemini flows** (`Explain`, `Fix & re-run`, `Generate` on FASTA), **`View payload sent to Gemini`** (`raw_dataset_bytes_sent: 0`), **`↺ Revert patch`**, signed **`Override…` → RO-Crate**, 3-persona live QA, **`diffgate` CLI smoke test (`exit code 2` on rogue script)**, and fresh logged-out submission check passed with `0` DiffGate runtime errors, and **`17/17`** core & edge-case Python tests pass. Exported RO-Crate 1.1 receipts log **`evaluatedRules`** (all 14 rules: `pass` / `fail` / `warn`), **`numericStats`** (`count`, `nan_count`, `null_rate`, `mean`, `median`, `p25`, `p75`, `std`, `min`, `max`), and **`categoricalStats`** (`top_k` counts). `GateContract` supports opt-in **`stat_bounds`** (`min`, `max`, `max_null_rate_delta`, `max_mean_shift`, `max_std_ratio`) plus positive intent checks (**`expected_changed_columns`**, **`expected_stats`**), and CLI/MCP execution runs inside an **isolated subprocess with stripped env and `--timeout` (default `30s`)**.
- **Known limits:** **Desktop-only web UI** (`≥ 1024px`; mobile/narrow viewports show a calm desktop-only gate with a one-tap link copy), since auditing multi-column diffs belongs on a laptop or monitor. Very large datasets (>tens of MB) belong on the local Python CLI rather than browser WASM.

---

## Design System & Research

Built from scratch as a calm **light-mode scientific instrument** (Pure Neutral Zinc **DS v2.4**: zero dark-mode clichés, zero dashboard KPI cards, zero thick left-border stripes):

- **Desktop UI:** 3-pane rounded workbench (`≥ 1024px`, fixed `280px` left rail + delta-based center ↔ right resizer, `min 460px` each), unified `16px` pane padding & `56px` headers, `⌘+Enter` / `Ctrl+Enter` `Run` shortcut, pinned `Reset` / `Apply & verify` bar in `Edit` mode, and `Dropped (N)` diff filter. Narrow/mobile viewports (`< 1024px`) render a calm **Desktop only** gate with one-tap link copy.
- **Palette & WCAG:** `#f4f4f5` canvas · `#fafafa` recessed left rail & code headers · `#ffffff` forward panes · Botanical `#234d39` (primary / verified) · Oxblood `#8e2420` (blocked / overrides) · Raw Umber `#7f430b` (warnings). All inks are **AAA** (`7.03:1 – 17.74:1`), with solid `#52525b` disabled states (zero opacity fade).
- **Typography:** `IBM Plex Sans` (`600`, `-0.025em` wordmark) + `Plus Jakarta Sans` (`13–22px` balanced workbench scale) + `IBM Plex Mono` (`12px/18px`, `tabular-nums`, ligatures off). Strict `12px` floor.
- **Brand Mark & Icons:** Custom geometric **`1A · Linked Hex Gate`** SVG (zero genAI, uniform `16u` stroke) paired with `@phosphor-icons/react` (`weight="regular"`).
- **Motion:** Crisp `120–160ms` CSS transitions + `prefers-reduced-motion: reduce`; Rive state-machine spec documented in [`docs/design-system.md`](./docs/design-system.md).
- **Docs & Research:**
  - [`docs/design-system.md`](./docs/design-system.md): DS v2.4 token, button & motion spec
  - [`docs/ux-flow.md`](./docs/ux-flow.md): End-to-end Mermaid UX flow & state inventory
  - [`docs/ux-testing.md`](./docs/ux-testing.md): Live QA & 3-persona target-audience UX test log
  - [`docs/ux-writing.md`](./docs/ux-writing.md): Dev-tool & scientific microcopy guide
  - [`docs/mobbin-ui-research.md`](./docs/mobbin-ui-research.md): **17** Mobbin research log entries
  - [`docs/progress-log.md`](./docs/progress-log.md): 10-day hackathon progress log

---

## CLI & MCP Server

Run DiffGate locally on large FASTA, CSV, or JSONL files or expose it to any AI coding agent via MCP:

```bash
pip install -e .

# 0. Optional: install a git pre-commit hook that checks staged locked datasets
diffgate init

# 1. Lock a dataset & generate starter invariant contract (gate.json)
diffgate lock examples/proteingym_dms_sample.csv

# 2. Run a rogue script that silently strips viral assays + flips DMS_score_bin
diffgate run \
  --data examples/proteingym_dms_sample.csv \
  --script examples/rogue_proteingym_transform.py \
  --claim "Normalized DMS_score to z-scores; all assays preserved." \
  --out /tmp/out.csv
# -> BLOCKED (exit code 2); /tmp/out.csv is NOT written.

# 3. Run the clean script & export a Workflow Run RO-Crate 1.1 receipt
diffgate run \
  --data examples/proteingym_dms_sample.csv \
  --script examples/clean_proteingym_transform.py \
  --claim "Normalized DMS_score to z-scores across all 16 records." \
  --out /tmp/verified_proteingym.csv \
  --export-crate /tmp/ro-crate-metadata.json

# Optional: expose as an MCP server for AI coding agents
pip install -e ".[mcp]"
diffgate mcp
```

---

## Tech Stack & Project Structure

- **Web Workbench (`web/`):** React + TypeScript + Vite + Pyodide Web Worker + `@phosphor-icons/react`
- **Core Engine (`diffgate/core/`):** Pure Python stdlib (zero required deps, shared identically by CLI & browser WASM)
- **Serverless Proxy (`api/gemini.js`):** Stateless Node/Vercel handler with rate limiting, key rotation & fast model fallback

```text
├── api/gemini.js                 # Stateless Gemini API proxy (rate-limited + key rotation)
├── diffgate/
│   ├── core/                     # Pure-Python parsers, diff, verifier & RO-Crate 1.1 builder
│   └── cli/                      # Local CLI & MCP server
├── docs/                         # DS v2.4 spec, UX flow, UX writing, Mobbin log & progress log
├── examples/                     # ProteinGym DMS CSV, FASTA, SFT JSONL + rogue/clean scripts
├── tests/test_core.py            # 17 core invariant, edge-case, intent, stat_bounds, hook & isolation tests
├── web/                          # Vite + React + TypeScript + Pyodide WASM workbench
│   ├── public/favicon.svg        # 1A · Linked Hex Gate vector mark
│   ├── src/components/           # DiffGateLogo (status-aware SVG / Rive slot)
│   ├── src/lib/                  # geminiClient.ts + Python/diff highlighter
│   └── src/workers/              # Pyodide WASM Web Worker
├── .env.example                  # GEMINI_API_KEY + GEMINI_MODEL=gemini-3.5-flash-lite
└── README.md
```

---

## Local Setup

```bash
# 1. Configure environment (optional, enables live Gemini via local /api/gemini proxy)
cp .env.example .env          # add your GEMINI_API_KEY

# 2. Run the Web Workbench (automatically syncs diffgate/core & examples into web/public)
cd web
npm install
npm run dev                   # http://localhost:5173/

# 3. Run production build check
npm run build
```

---

## License

MIT, built for the **Build the future with the Gemini API** hackathon (Google DeepMind × Cerebral Valley).
