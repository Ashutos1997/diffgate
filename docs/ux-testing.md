# DiffGate — Live UX & Audience QA Log

Live browser verification against the production workbench (`1440×900`, Chrome) across Day 1 polish passes and 3 target-audience persona journeys.

> **Status:** All core checks passed with **`0` DiffGate runtime console errors**. Every friction item spotted during testing has been fixed and deployed on `main`.

---

## 1. Visual & Interaction QA Checklist

| Area | Check | Result |
|---|---|---|
| **Cold boot & first paint** | Full-height left skeleton (`Protections` + `SHA`), dimmed center editor (`opacity: 0.6`), centered right loading pill, flush `56px` grey headers across middle & right panes | **PASS** |
| **ProteinGym DMS (`Blocked`)** | `16px` left/right padding across all 3 panes; `SARS`, `HIV`, `IAV`, and `DMS_score_bin` hit pills stand out vs muted untouched pills | **PASS** |
| **Center editor & Claim** | `Regenerate script with Gemini` aligned flush left with balanced bottom padding; compact 1-line `Claimed summary` band | **PASS** |
| **Right-pane tabs & RO-Crate** | Uniform `12px` gap below `Checks \| Diff \| RO-Crate`; single-line `ro-crate-metadata.json` toolbar (`Formatted \| Raw` + `Copy`) | **PASS** |
| **Action hierarchy** | Quiet neutral `Override…` and `Export receipt` clearly subordinate to Botanical `Fix & re-run` | **PASS** |
| **Idle state (switching datasets)** | `Protein Panel` (`8 seqs`) and `Mutation SFT` (`8 rows`) show `Verification Waiting to run` with **no** muted tab pills and zero stale row-count flashes | **PASS** |
| **API key modal** | `×` close button, clean subtitle (no em dash), `Server proxy active · 0 raw rows sent` status strip, show/hide eye toggle, docked `60px` footer, `Escape` close, `<form>` wrapper clears Chromium DOM notice | **PASS** |
| **Brand & keyboard** | `DiffGate` wordmark in `IBM Plex Sans` (`600`, `-0.025em`); `⌘+Enter` / `Ctrl+Enter` runs sandbox cleanly | **PASS** |
| **Console health** | Runtime errors or warnings from DiffGate | **PASS (0)** |

---

## 2. Target-Audience Persona Tests

### Persona A — Computational Biologist (ProteinGym / DMS Silent-Failure Triage)
- **Goal:** Spot silently dropped viral assays and a flipped binary label before committing normalized data.
- **Checks:**
  - All 4 hit pills (`SARS`, `HIV`, `IAV`, `DMS_score_bin`) visible **without scrolling** inside `Protections` at `1440×900` — **PASS** *(after `618c2e3`)*.
  - Cross-pane traceability (`Claimed summary` struck through, `transform.py` lines `7` & `19` highlighted, `Blocked` headline, `-6 rows` / `16 → 10`) — **PASS**.
  - `RO-Crate` receipt contains verified `sourceDataset`, `uniprotAccessions`, and `sourceUrl` citations — **PASS**.
  - `Diff` tab clarity when every numeric row changes (`DMS_score` z-scoring emits one `@@ -1,17 +1,11 @@` hunk) — **PASS** *(fixed via `Dropped (N)` toggle in `08cfae0`)*.

### Persona B — ML Data Engineer (Zero-Trust AI & Reversibility)
- **Goal:** Verify Gemini cannot approve its own output, inspect outbound payloads, and confirm safe recovery.
- **Checks:**
  - `Explain` (read-only) displays findings stamped `verdict unchanged`; verdict stays **`Blocked`** — **PASS**.
  - `View payload sent to Gemini` explicitly shows `"raw_dataset_bytes_sent": 0` with zero raw dataset rows — **PASS**.
  - `Override…` requires a written justification and states `gateStatus: BLOCKED` and `decision: force_approved` are recorded permanently — **PASS**.
  - `Demo: Clean` + `⌘+Enter` flips verdict cleanly to **`Verified`** (`0 violations`), unlocks `Export RO-Crate` / `Download output`, and marks `matches diff` — **PASS**.

### Persona C — Bioinformatician (Custom Rules & CI Handoff)
- **Goal:** Adjust contract rules for a FASTA panel and export the contract for local CLI/CI use.
- **Checks:**
  - `Protein Panel` idle header shows `Verification Waiting to run` with no muted tabs — **PASS**.
  - `Protections` `Edit` mode keeps **`Reset`** and **`Apply & verify`** visible immediately without scrolling — **PASS** *(pinned sticky bar in `08cfae0`)*.
  - `Export gate.json` and `Copy CLI` visible and clickable — **PASS**.

---

## 3. Issues Caught & Fixes Shipped

| Commit | Issue Caught | Fix Applied |
|---|---|---|
| `39a278f` | Muted `Checks \| Diff \| RO-Crate` pills lingered on empty idle right-pane header | Removed muted pills from idle state in Paper `01` and `web/src/App.tsx` |
| `618c2e3` | `DMS_score_bin` (4th locked column) sat slightly below the fold at `1440×900`; Chromium logged a verbose notice for unwrapped password input | Tightened left-pane vertical rhythm (~`50px` saved, keeping `16px` horizontal padding); wrapped API key modal in `<form onSubmit>` with `autoComplete="off"` |
| `08cfae0` | `Apply & verify` inside `Edit` mode scrolled below the fold; unified diff required scrolling past 10 modified rows to inspect 6 dropped viral rows | Pinned `Reset` + `Apply & verify` in the sticky bar above `SHA`; added **`Dropped (N)`** filter toggle beside `Wrap` in `Diff` tab (synced to Paper `04`) |

---

## 4. External User Feedback (Real Audience)

### dev.to — Production Verification & Data Engineering Feedback (Jan 2, 2027)
- **Validated:** *"The agent grades its own homework"* matches real production AI data corruption; keeping execution browser-local is essential for private scientific data.
- **Gap #1 (Fixed in `006d6df`):** Exported `ro-crate-metadata.json` listed only `violations` (what failed), not every rule evaluated (including passing ones) or before/after numeric stats. Added **`evaluatedRules`** (all 12 core rules with `pass` / `fail` / `warn` + `violationCount`) and **`numericStats`** straight into `#transform-action` (`13/13` tests passing).
- **Gap #2 (Closed — fingerprints in `23605ce` + `stat_bounds` on Day 3):** Schema invariants catch structural corruption but not subtle semantic drift (e.g. normalizing with the wrong denominator). Added pure-Python **`p25`**, **`p75`**, **`null_rate`** inside `numericStats`, **`categoricalStats`** (`top_k` counts for low-cardinality columns), and opt-in **`stat_bounds`** (`min`, `max`, `max_null_rate_delta`, `max_mean_shift`, `max_std_ratio`) on `GateContract` evaluated deterministically and logged in `evaluatedRules` (`13` rules, `15/15` tests passing, zero UI bloat).

### Reddit — `Deto` (`PhD | Industry`) & Channel Note (Jan 2, 2027)
- **`r/bioinformatics` (first comment) — Messaging lesson:** Leading with abstract framing (*"trust and control when AI agents edit scientific datasets"*) left a PhD bioinformatician unclear on what the tool actually does. Always lead outreach, README, and demo intros with the **concrete failure** (*"AI script exits 0 but silently drops 6 viral rows and flips a label"*).
- **`r/bioinformaticstools` (second comment) — Workflow & spec feedback:**
  - *CLI overhead:* "Exiting a CLI workflow to use a browser is way more overhead than anyone wants." → Positioning lesson: emphasize **`diffgate` CLI & MCP server** (`diffgate lock`, `diffgate run`, `diffgate mcp`) first; treat the browser UI as the zero-install sandbox/demo.
  - *Spec burden:* "Pre-specifying everything you don't want an agent to do is impossible." → Clarify that DiffGate **auto-generates safe defaults** from the input (`keep IDs`, `no duplicates`, `preserve columns`, `seq lengths`, `max new NaNs`) and logs automatic before/after distribution fingerprints with zero manual rule writing.
  - *Trust skeptic:* Noted *"if you can't trust the LLM, just write it yourself"* (uses Codex, sees less need for small scripts). Validates positioning DiffGate for **shared pipelines, large transforms, and team review** rather than quick 10-line one-offs.
- **Channel note:** `r/bioinformatics` Rule 4 prohibits AI posts; community pointed to **`r/bioinformaticstools`** for future feedback posts.

### Discord DM — `mariya6028` (Data Engineer & Bioinformatician, Jan 2, 2027)
- **Context:** Sent the updated concrete-bug + CLI/MCP-first message with both the live sandbox and GitHub README.
- **Verbatim feedback:**
  - *"i don't have enough context to really understand what im looking at here. it's late where i am but would love to understand more about the project tomorrow. ah looked at the github readme"*
  - *"offhand - my question is, why do I need this tool?"*
- **Takeaway & pattern:** Both **Deto** (Reddit) and **Mariya** (Discord) asked *"why do I need this?"* within the first 30 seconds, even after seeing the updated description. Keep pitches free of jargon (`RO-Crate`, `DMS_score_bin`, `Pyodide WASM`, `MCP`) and lead with the plain analogy: a **pre-commit check for datasets** used *only* when you let an AI coding agent run scripts on CSV/TSV/FASTA/JSONL files. Awaiting Mariya's deeper follow-up tomorrow.

### Direct Tester — `Davi` (Biological Sciences major, non-specialist, Jan 2, 2027)
- **Context:** Tested the live workbench (`https://diffgate-sci.vercel.app/`) with no prior technical brief beyond the plain 2-line pre-commit explanation.
- **Verbatim findings:**
  - *10-second clarity:* *"No, it wasn't clear to me in the first 10 seconds. I thought it was ready-to-use code that I was supposed to run, and I felt a bit lost. I didn't realize that the tool had already caught a problem."*
  - *Mental model gap (`Protections`):* *"The 'Protections' were also confusing at first. I thought they were instructions for the AI to follow, like 'do not duplicate IDs'. Later I understood that they are checks that run after the script and block the result if a rule is broken."*
  - *Guidance:* Suggested a short sentence explaining what the app does, a quick step-by-step for the demo, or an `About` section.
  - *Validation:* *"Once I understood it, I thought the idea was really useful."*
- **Fixes shipped (`2950b23`, Paper `01`–`03` synced):**
  1. Renamed `Protections` → **`Gate checks`** with a `12px` subtitle (`Post-run · blocks export`).
  2. Added the auto-run cue on the `Blocked` verdict line (`Demo ran · exit 0 · -6 rows (16 → 10) · 6 raw hits`).
  3. Added a quiet **`?` About** button beside `API key` opening a 3-step summary popover (closes on outside click or `Escape`, zero wizard clutter).

### Discord — `I'm Autumn` (`hermes-plugin-passkey-gate` Author, Day 3, Jan 3, 2027)
- **Context:** Shared DiffGate with a developer who built `hermes-plugin-passkey-gate` for gating terminal commands.
- **Verbatim takeaways:**
  - *Positive intent verification:* *"it would also be interesting to see if it does what I expect when I intend for it to edit data."* (Beyond catching unintended drops/flips, verify that the requested edit actually took effect, e.g. z-score mean ≈ 0, std ≈ 1.)
  - *Stronger sandboxing:* *"a slightly better approach would be to have the agent work in a sandbox so you can validate exactly what is happening as they can be a bit tenacious and get around controls once they find them!"*
- **Status:**
  - **Positive intent assertions shipped:** Added opt-in **`expected_changed_columns`** and **`expected_stats`** (`mean`, `std`, `min`, `max`, `median`, `tol`) on `GateContract`, evaluated deterministically under **`expected_intent`** (`14` rules in `evaluatedRules`, `17/17` tests passing, zero UI change).
  - **Sandboxing:** Browser runs in **Pyodide WASM** (`0` raw rows leave tab); CLI runs in a **stripped-env subprocess with `--timeout`** (`7f62ca8`). Full OS/container isolation (Docker/bubblewrap) documented honestly as the production wrapper.

---

## 5. Manual Spot-Check Remaining
- **Center ↔ Right split-pane resizer:** synthetic browser automation could not emulate pointer-capture drag across the divider; verify one quick manual drag + double-click reset before recording the demo video.
