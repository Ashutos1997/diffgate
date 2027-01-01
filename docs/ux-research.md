# DiffGate — UX Research & Usability Blueprint

**Date:** January 1, 2027  
**Build Audited:** `main @ cec6416` + uncommitted WCAG/ARIA polish (`web/src/styles.css`, `web/src/App.tsx`)  
**Reference:** [DiffGate_Session_Export.pdf](./DiffGate_Session_Export.pdf)  
**Hackathon Constraint:** Non-dashboard UX (no KPI cards, charts, integrity scores, or analytics overview tabs). Active editor / terminal / merge-gate workflow only.

---

## 1. Research Goals

1. **First-15-seconds comprehension:** Can an async hackathon judge (or new researcher) immediately understand *what went wrong* and *why DiffGate blocked the commit* without reading a README?
2. **Researcher trust model:** What evidence makes a computational biologist or ML-for-science engineer trust a pre-commit gate—especially when Gemini is also part of the loop?
3. **Friction audit:** Where does the current 3-pane Pyodide workbench slow users down, hide critical diff context, or require insider knowledge?
4. **Validation plan:** Define a repeatable 5-task usability test protocol to run before final submission (Jan 11, 2027).

---

## 2. Target Users & Mental Models

| Segment | Share of UX | Primary Tools & Formats | Core Fear | What Builds Trust |
|---|---|---|---|---|
| **Bio/protein & comp-bio researchers** (PhDs, postdocs, research engineers) | **90%** | Python, Snakemake/Nextflow, Git, ProteinGym DMS CSV, FASTA, SFT JSONL | AI coding agent silently drops viral assays/sequences, truncates residues, or flips labels—breaking benchmark comparability | Exact removed IDs, cell-level before/after values, immutable SHA-256 lock, zero data leaving browser |
| **Applied ML engineers** (SFT/eval prep) | Secondary | JSONL, Python scripts, CI gates | Duplicate IDs, silent row loss, NaN drift, schema changes slipping into training runs | Deterministic exit codes (`EXIT=2`), diffable `gate.json` contract, one-click repair |
| **PIs & peer reviewers** | Secondary | Papers, supplementary zip/JSON-LD | Unverifiable claims ("all assays preserved") vs. actual pipeline output | Tamper-evident Workflow Run RO-Crate receipt with signed override reason |
| **Hackathon judges** (async, DeepMind × Cerebral Valley) | Demo lens | Browser link + ~2-min video | Generic wrapper / chatbot / dashboard | Unmistakable silent-deletion catch → Gemini auto-fix → `PASS` → RO-Crate receipt in < 30s |

### Key Mental-Model Principle
> *"Containment tells us what an agent could not do. Proof tells us what it actually did."*

Users already trust **GitHub PR diffs** and **CI merge gates** (`red = blocked, green = pass`). They do **not** trust an LLM declaring "all checks passed" without deterministic receipts.

---

## 3. Competitive & Pattern Benchmarking

| Reference Tool | Pattern to Borrow | Anti-Pattern to Avoid |
|---|---|---|
| **GitHub PR Review** | Sticky merge-gate status bar, explicit red/green unified diff, blocking check list, human override with mandatory reason | Hiding important mutations inside collapsed giant diffs |
| **VS Code / Cursor Diff** | Dark monospace editor, clear line numbers, instant keyboard focus, literal non-ligature operators (`->`, `!=`) | Dense menus that compete with the code + diff |
| **`pytest` / Pre-commit CLI** | Deterministic `PASS`/`BLOCKED`, zero-fluff stdout, exact rule IDs, reproducible exit codes | Vague "AI warning" prose without concrete IDs or row deltas |
| **Workflow Run RO-Crate 1.1** | Machine-readable JSON-LD provenance receipt downloadable directly from the gate | Dumping raw JSON-LD as the *only* summary without plain-language labels |

---

## 4. Heuristic & Walkthrough Findings (Current Build)

Grounded in live testing across **ProteinGym DMS CSV**, **FASTA Protein Panel**, and **Mutation SFT JSONL** (both Rogue & Clean flows):

### What Works Strongly
- **Instant zero-setup proof:** Pyodide boots in-browser and executes rogue/clean scripts in **6–34ms** with zero server RCE risk.
- **Unmistakable `BLOCKED` verdict:** Red banner (`COMMIT BLOCKED · 6 blocking violation(s)` · `Δrows=-6`), concrete ID pills (`HIV1_ENV_2018::D368R`, `SARS2_RBD_2020::N501Y`), and exact rule names (`preserve_all_ids`, `immutable_columns`, `claim_vs_diff_contradiction`).
- **Clear role separation:** Section header explicitly labels `DETERMINISTIC CHECKS (ZERO LLM)` separately from `Explain w/ Gemini` and `Reject & Auto-Fix (Gemini)`.
- **Non-dashboard purity:** Zero KPI cards, charts, or vanity scores.

### Friction Points Identified

| # | Severity | Area | Finding | Why It Matters |
|---|---|---|---|---|
| 1 | **P0** | First-load / Onboarding | Idle state shows instructions in the right pane, but requires clicking **Run Rogue Demo** before any diff/violation appears. | Async judges who only scan the initial load for 5 seconds may miss the core value prop. |
| 2 | **P0** | `Unified Diff` Readability | Long CSV/JSONL lines clip horizontally past `mutated_sequence` — the **actual changed value** (`DMS_score`, `DMS_score_bin`, or added `seq_length`) is pushed off-screen right! | In the ProteinGym clean/rogue diff and SFT JSONL diff, users have to scroll horizontally just to see *what actually changed* on each row. |
| 3 | **P1** | Contract Inputs (`Left Rail`) | `preserve_id_patterns` (`SARS, HIV, FLU, IAV, RSV, HCV, EBOV, C`) and `immutable_columns` (`DMS_id, mutant, mutated_sequence, DMS_`) truncate visually in single-line inputs. | Researchers can't verify the full active protection list at a glance without clicking and scrolling inside each input. |
| 4 | **P1** | Placeholder Ambiguity | In **FASTA**, `SARS, HIV, IAV` renders as a dim placeholder even though `preserve_id_patterns` is empty (`[]`). | Easy to misread as active protection (we literally noticed this during testing!). |
| 5 | **P1** | `RO-Crate Receipt` Scannability | Shows raw JSON-LD immediately with no quick metadata header above it (input hash, output hash, verdict, override status). | PIs/judges want a 2-line human-readable header confirming *what* is signed before reading or downloading JSON-LD. |
| 6 | **P2** | `agent_claimed_summary` Discoverability | Input is tucked below `transform.py` with a truncated line (`...with zero rows droppe`). | Claim-vs-diff contradiction is one of DiffGate's signature features, but the quoted claim can be clipped mid-word. |
| 7 | **P2** | Export Feedback | Downloading output or RO-Crate receipt triggers browser download with no subtle confirmation line in the console log. | Researchers want confirmation that the receipt/export action succeeded. |
| 8 | **P2** | Terminology | Terms like `BYOK` and `RO-Crate` lack 1-line inline tooltips for newcomers. | Keeps power-user UI terse while onboarding non-specialists cleanly. |

---

## 5. Prioritized Design Recommendations (Non-Dashboard)

### P0 — High Impact for Both Researchers & Judges
1. **Improve `Unified Diff` visibility for wide CSV/JSONL rows:**
   - Add a **Wrap lines** toggle (off/on) right inside the `Unified Diff` view OR highlight **changed tokens inline** (so `DMS_score_bin: 0 → 1` and `"seq_length": 60` stand out without horizontal hunting).
2. **Pre-run cue / guided highlight on idle state:**
   - Keep the idle screen clean, and emphasize **Run Rogue Demo** subtly (or add a 3-step micro-flow hint: `1. Run Rogue Demo → 2. Inspect Violation → 3. Reject & Auto-Fix`).

### P1 — Trust & Clarity Fixes
3. **Eliminate truncated contract inputs:**
   - Switch `preserve_id_patterns` and `immutable_columns` to compact auto-wrapping `<textarea rows={2}>` or chip tags so users always see every protected subset and column.
   - Change the FASTA placeholder to `"None active (e.g. SARS, HIV, IAV)"` so inactive vs. active rules are unmistakable.
4. **Compact human-readable receipt line in `RO-Crate Receipt`:**
   - Above the raw JSON-LD `<pre>`, show a single monospace header line (`input_sha256 · output_sha256 · decision · approver`) + **Copy JSON** button.

### P2 — Polish
5. **Expand `agent_claimed_summary` to full visibility** (2-row textarea or tooltip) so contradiction checks compare visibly complete text.
6. **Log downloads to the sandbox console** (e.g., `[export] Saved proteingym_dms_sample.csv.ro-crate-metadata.json`).
7. **Inline tooltips** on `RO-Crate`, `BYOK`, and `SHA-256 lock`.

---

## 6. 5-Task Usability Test Protocol

Recruit **3–5 participants** (mix of comp-bio/ML researchers + 1–2 non-bio engineers mimicking hackathon judges). Do not coach; observe silently and record time-on-task + confusion points.

| Task | Prompt | Success Metric |
|---|---|---|
| **T1 — 15s First Impression** | *"Open the app and tell me in one sentence what this tool does and what happens if you click Run Rogue Demo."* | Correctly names dataset tampering / diff gate within 15s |
| **T2 — Diagnose the Silent Failure** | *"Run the Rogue Demo on ProteinGym. Without reading the code, tell me what the script actually changed vs. what it claimed."* | Identifies dropped viral assays + `V157F` `DMS_score_bin` flip + claim contradiction within 45s |
| **T3 — Check Contract Protection** | *"Tell me which columns and viral assays are currently protected on this dataset, and switch to FASTA to compare."* | Accurately distinguishes active `preserve_id_patterns` from inactive/empty state |
| **T4 — Repair & Verify** | *"Fix the blocked ProteinGym script using Gemini (or Run Clean) and verify it is safe to export."* | Reaches `GATE PASS`, spots `16/16 records intact`, downloads output |
| **T5 — Provenance / Override** | *"Force-approve a blocked run with a reason and locate that reason inside the exported receipt."* | Completes override form and verifies `approver` + `reason` appear in `RO-Crate Receipt` |

### Post-Test Debrief Questions
1. *"Which part made you trust (or distrust) the `PASS`/`BLOCKED` verdict?"*
2. *"Would you use the local CLI/MCP version in your real research repo? What's missing?"*
3. *"Was there any point where you had to scroll horizontally or guess what changed?"*

---

## 7. Open Research Questions (Resolved — Day 1)
- ~~Should **Clean Demo** on `Unified Diff` offer a "Show changed columns only" view, or is a **Wrap lines** toggle sufficient?~~ **Resolved:** **`Wrap: On` by default** keeps diffs scannable without losing full-row provenance.
- ~~Should **FASTA** enable default viral `preserve_id_patterns` (`SARS, HIV, IAV`) or keep `[]`?~~ **Resolved:** Keep **`[]` by default** with an explicit `"None active (e.g. SARS, HIV, IAV)"` placeholder so users never mistake inactive hints for active rules.
- ~~On first visit, should the app stay idle or auto-run the ProteinGym Rogue Demo?~~ **Resolved:** **Auto-run ProteinGym Rogue Demo** on first load so judges land directly on the unmistakable `BLOCKED` proof state.

## 8. Locked Visual Direction (Day 1)
- **Light Mode — Warm Archival DS v2.1** ([`docs/design-system.md`](./design-system.md)): calm research instrument (`Plus Jakarta Sans` + `IBM Plex Mono`, even `2px` spacing grid, `≥12px` type floor, WCAG 2.2 AA/AAA verified).
- **3-Pane Workspace** with soft rounded panes & `10px` gutters (benchmarking **Gemini Notebook**, **Cofounder**, **incident.io**, **Slite**, **Elicit**). See [`docs/mobbin-ui-research.md`](./mobbin-ui-research.md).

---

## Day 2 Refinement: Assumptions vs. Real Feedback (Jan 2, 2027)

Original Day 1 assumptions are kept intact above for traceability. Real outreach on Reddit (`Deto`, PhD | Industry), dev.to, and Discord (`mariya6028`, data engineer & bioinformatician) produced the following evidence-backed refinements:

| Dimension | Day 1 Assumption | Real Feedback | Refined Answer (Day 2) |
|---|---|---|---|
| **Target Audience** | All bioinformaticians, computational biologists, and ML data engineers | Both Deto and Mariya questioned why someone who writes/checks small scripts manually needs another tool | Same domain, sharper filter: **the subset actively letting AI coding agents (Claude Code, Codex, Cursor) run scripts on CSV, TSV, FASTA, or JSONL files** |
| **Opening Framing** | Abstract framing (*"trust and control when AI agents edit scientific datasets"*) | Deto (`r/bioinformatics`): *"Can you explain what it's for?"*; Mariya (Discord): *"why do I need this tool?"* | Plain analogy first: **pre-commit check for datasets when AI agents edit your files**. Save jargon (`RO-Crate`, `WASM`, `MCP`) for technical sections |
| **Entry Surface** | Browser-first workbench | Deto (`r/bioinformaticstools`): exiting a CLI workflow to use a browser is too much overhead | **CLI & MCP server first** (`diffgate lock`, `diffgate run`, `diffgate mcp`); browser app is the zero-install sandbox/demo |
| **Spec Burden** | User edits rules in `Protections` | Deto: pre-specifying everything you don't want an agent to do is impossible | Lead with **auto-generated safe defaults** (`keep IDs`, `no duplicates`, `preserve columns`, `seq lengths`, `NaN limits`) + automatic before/after stats |
| **Receipt Completeness** | Log violations + hashes | dev.to: postmortems also need passing rules and semantic distribution shifts | Exported RO-Crate 1.1 now logs **`evaluatedRules`** (all 12 rules: `pass` / `fail` / `warn`), **`numericStats`** (`p25`/`p75`/`null_rate`), and **`categoricalStats`** (`top_k`) |

Full verbatim logs live in [`docs/ux-testing.md`](./ux-testing.md).
