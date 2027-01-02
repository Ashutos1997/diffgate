# DiffGate — 10-Day Hackathon Progress Log

**Hackathon:** Google DeepMind × Cerebral Valley — *Build the future with the Gemini API*  
**Focus Area:** Science and discovery *(optional hackathon focus area)*  
**Deadline:** Jan 10, 2027 11:59 PM PT / Jan 11, 2027 1:29 PM IST  
**Repo:** `https://github.com/Ashutos1997/diffgate` *(Public as of Jan 2, 2027)*  
**Paper Design File:** Diffgate — DS v2.4 & UI  
**Hard Constraints:** Runtime Gemini API call · Public repo & live URL (no paywall) · New work only · **No dashboard as main feature**, no Streamlit, no basic RAG, no chatbot, no medical advice.

---

## Day 1 of 10 — Jan 1, 2027

### Focus
Audit working prototype, fix sandbox/parser bugs, complete UX & Mobbin research, lock the UX flow, and finish the full **Warm Archival Design System v2.1** + **6-screen 3-pane UI** in Paper.

### Completed Today
- **Repo & Runtime Fixes (`main @ cec6416` + local edits):**
  - Fixed Pyodide worker return value (`web/src/workers/pyodide.worker.ts`) — trailing `if/else` previously returned `undefined`.
  - Fixed SFT JSONL parser (`diffgate/core/parsers.py`) — removed `"protein"` metadata column from `seq_cols` so Clean SFT passes cleanly.
  - Added rate limiting & model fallback retries (`api/gemini.js`, `diffgate/core/gemini.py`).
  - Added initial WCAG/ARIA/focus polish, `Wrap lines` toggle, syntax highlighter (`web/src/lib/highlight.tsx`), inline diff pairs, and auto-run ProteinGym Rogue Demo (`web/src/App.tsx`, `web/src/styles.css`).
  - Verified manually in browser across all 3 scenarios (**ProteinGym DMS CSV**, **FASTA Protein Panel**, **Mutation SFT JSONL**) — both **Rogue (`BLOCKED`)** and **Clean (`PASS`)** now behave correctly in Pyodide.
  - Verified `6/6` core unit tests + CLI smoke tests (`EXIT=2` Rogue, `EXIT=0` Clean) + clean `web/` build (`tsc --noEmit` + Vite).
- **UX & UI Research (`docs/`):**
  - Archived initial session export (`docs/DiffGate_Session_Export.pdf`).
  - Wrote UX Research & Usability Blueprint (`docs/ux-research.md` + `docs/ux-research.html`).
  - Wrote **UX Writing & Microcopy Guide** (`docs/ux-writing.md`) grounded in dev-tool / scientific-software / HITL AI diff research.
  - Mapped complete end-to-end UX flow (`docs/ux-flow.md`).
  - Logged **15 Mobbin & UI research entries** (`docs/mobbin-ui-research.md`), covering Cofounder, Gemini Notebook, incident.io, Slite, Elicit, Graphite, GitLab, Superhuman Docs, Mistral AI, Mintlify, Devin, Hex, Fabric, Google AI Studio, Adaline, Grok, Cursor, Braintrust, Tines, WRITER, Databricks, Snowflake, Postman, OpenAI Platform, and Browserbase.
- **Design System v2.4 & Paper Finalization (`13 artboards`, `0 stragglers`):**
  - **Palette:** Evolved Warm Archival → **Pure Neutral Zinc** (`#f4f4f5` canvas, `#fafafa` recessed rail/code, `#ffffff` sheets, `#e4e4e7` borders, `#18181b` / `#3f3f46` / `#52525b` AAA inks) + **Botanical `#234d39` / Oxblood `#8e2420` / Raw Umber `#7f430b`**.
  - **1 UX Flow:** `DiffGate — Complete UX Flow (DS v2.1)`.
  - **1 Custom Brand Mark Sheet:** `DiffGate — Custom Logo & Domain Icons (256 Grid)` — sculptural **`1A · Linked Hex Gate`** vector mark (no genAI, uniform `16u` Phosphor stroke).
  - **4 DS Sheets (all synced to v2.4):**
    - `DiffGate — DS v2.4: Palette & WCAG Audit`
    - `DiffGate — DS v2.4: Typography & Components` (balanced `12–22px` workbench scale, tactile segmented tabs)
    - `DiffGate — DS v2.4: Buttons, Icons & States` (6×6 matrix, Phosphor `weight="regular"`, solid `#52525b` disabled — no opacity fade)
    - `DiffGate — DS v2.4: Motion & Rive Micro-Interactions` (`GateLogoSM`, `VerdictSM`, `BridgeSM`, `DropSM`, CSS `120–160ms` transitions, `prefers-reduced-motion` fallback)
  - **7 Refined 3-Pane UI Screens (`01`–`07`):**
    - `01 · Entry & Locked Contract` (anchored `Verification · Waiting to run` header + muted tabs + centered empty well)
    - `02 · Edit, Loading & Explain` (`Drafting patch with Gemini…`, uniform-border elevated explanation card — zero left stripe, updated `Apply & verify` copy)
    - `03 · BLOCKED · Checks` (grouped `3 protected subsets lost 6 viral records` row, aligned `Protections 3 hit` ↔ `Checks (3)`, `Wrap` + `Copy` editor icons, scroll fade, untruncated footer)
    - `04 · BLOCKED · Redline Diff` (`2px` vertical left accent bars on changed lines, aligned `Checks (3)`, clean footer)
    - `05 · PASS & RO-Crate Receipt` (`0 violations. All 16 records verified.`, connected `ro-crate-metadata.json` deliverable card with zero duplicate pills)
    - `06 · Error, Override & API Key` (uniform-border `#fdf7f7` traceback card — zero left stripe)
    - `07 · Empty, Loading & Error States` (8 states w/ centered `20px` Phosphor icon wells)
  - **Wrote canonical specs:** [`docs/design-system.md`](./design-system.md) (DS v2.4) & [`docs/ux-writing.md`](./ux-writing.md).
- **Frontend Sync (`web/` — DS v2.4) & Live Chrome User Test:**
  - Installed `@phosphor-icons/react`, updated `favicon.svg`, `DiffGateLogo.tsx` (w/ `status` slot ready for `gate-logo.riv`), `styles.css`, and `App.tsx` with Pure Neutral Zinc, all 6 visual polish upgrades, balanced type scale, `Protections` card redesign, micro-interactions, S1 idle right pane, grouped subset checks, editor `Wrap` + `Copy`, and all `07` empty/loading/error states.
  - Ran live first-time **computational biologist / protein ML engineer** user test in Chrome (`http://localhost:5173/`, zero DiffGate runtime errors, recording saved).
  - Fixed **all P0–P2 issues** found in testing:
    - **P0:** CSS `counter-increment` line numbers on `.code-line::before` so `Wrap` never shifts line numbers or drops red rogue highlights; Soft Sage active `Wrap` state.
    - **P1:** Sticky `Rules changed → Verify` bar always visible above `Input SHA-256`; updated `Edit` drawer copy; aligned `Protections N hit` ↔ `Checks (N)`; consistent sentence-case violation titles; deduped 6 IDs; trimmed `Export receipt` so 3rd-pane bottom bar never truncates.
    - **P2:** Inline comma spacing after hit chips, FASTA `8 seqs locked`, explicit `id`/`name` on checkboxes & code editor textarea.
  - Verified clean production build (`cd web && npm run build` passed in **2.70s**).
- **Live Gemini API Hardening & E2E Test (Completed Same Day):**
  - Switched default model from deprecated `gemini-2.5-flash` (`HTTP 404`) → live **`gemini-3.5-flash-lite`** with fast fallbacks (`gemini-3.1-flash-lite` 991ms, `gemini-flash-lite-latest` 1.2s) in `api/gemini.js`, `web/vite.config.ts`, `web/src/lib/geminiClient.ts`, `web/src/App.tsx`, and `.env.example`.
  - Added server-side key rotation (`GEMINI_API_KEY`..`GEMINI_API_KEY_9`) on `429`/`503` in `api/gemini.js` and local dev `/api/gemini` proxy in `web/vite.config.ts` (zero keys exposed to browser).
  - Hardened `web/src/lib/geminiClient.ts`: BYOK fallback retries + safe `parseJsonResponse`.
  - **Live Chrome E2E Test (all 3 Gemini flows passed with 0 DiffGate runtime errors):**
    - `Explain with Gemini (read-only)`: accurate viral-drop & `DMS_score_bin` diagnosis; gate stayed **`Blocked`**.
    - `Fix & re-run`: drafted clean patch, Pyodide auto-re-ran → **`Verified`** (`0 violations. All 16 records verified.`, RO-Crate `PASS` / `committed`).
    - `Generate script with Gemini` on **Protein Panel (FASTA)**: valid stdlib `re` transform, Pyodide ran in `13ms` → **`Verified`** (`8/8 seqs`).
  - Core Python tests: **`6/6` passed**.
  - Applied final tiny polish: uniform `60px` bottom bar (`--pane-footer-h: 60px`), left-footer vertical padding, `id="dg-file-upload"` / `name="dataset_file"`, `Override…` & `Export receipt` secondary buttons, `6 raw hits` sub-note, clean `Protected subsets` chip spacing.
  - **Trust, Control & Final DS v2.4 Sync (Completed Same Day):**
    - Updated `diffgate/core/rocrate.py` (`model_id`) & `diffgate/core/gemini.py` (`DEFAULT_MODEL`, `FALLBACK_MODELS`) from deprecated `gemini-2.5-flash` → **`gemini-3.5-flash-lite`** (`gemini-3.1-flash-lite`, `gemini-flash-lite-latest`); dropped deprecated 404 models from `api/gemini.js`.
    - Replaced all generic sparkle icons across Paper (`01`, `02`, `03`, `06`) and `web/src/App.tsx` with the exact monochrome filled **`GeminiLogo`** SVG from `assets/tools/gemini.svg`.
    - Cleaned all 29 leftover warm archival hex codes across Paper `01`–`06` → Pure Neutral Zinc (`#FAFAFA`, `#F4F4F5`, `#E4E4E7`, `#D4D4D8`); verified `0` warm neutral hexes in `web/src/`.
    - Locked uniform `60px` bottom footer bars on `06` (`Secondary left, Primary right`) and upgraded bottom-left `SHA` footer on `01`, `03`, and `web/` to a single centered `36px` joined copy chip (`12px` even padding).
    - Replaced chevron breadcrumbs with **Option A1** true dead-center window title across Paper `01`–`06` and `web/` (`topbar-center`).
    - Added **`↺ Revert patch`**, **`View payload sent to Gemini`** (`schema + diff only · 0 raw rows`), 1-line **verdict provenance stamp**, and explicit **`verdict: OVERRIDDEN`** consequence copy in both Paper and `web/`.
    - Refreshed 5-step UX flow (`assets/ux-flow.jpg`), added high-contrast X launch card (`assets/diffgate-x-day1-v2.jpg`) & Trust & Control X card (`assets/diffgate-x-trust-control.jpg`).
    - Fixed `diffgate/core/rocrate.py` `#output-<hash>` naming to label honestly: `(verified output)` / `(overridden output)` / `(blocked output)`; updated override UI copy & Paper `06` to show exact JSON-LD fields (`gateStatus: BLOCKED`, `decision: force_approved`).
    - Fixed live `.tsv` delimiter bug in `diffgate/core/parsers.py` (`_detect_delimiter`) + expanded `tests/test_core.py` to **`12/12` passing** (empty/header-only CSV, CRLF, new `NaN`, dropped locked column, duplicate IDs, RO-Crate labels, TSV).
    - Fixed cross-dataset patch/provenance leak in `web/src/App.tsx` (reset `previousPatch`, `repairedBy`, `showExplainPayload` on dataset switch).
    - Fixed Paper DS v2.4 pill & segmented tab vertical centering (`inline-block` → `flex`) across `Typography & Components` + UI screens `02`–`05`; cleaned remaining warm beige states on `Buttons, Phosphor Icons & States`.
    - Second live Chrome E2E pass: **`5/5` trust & control checks passed** (`Explain` + `View payload sent to Gemini` w/ `raw_dataset_bytes_sent: 0`, `Override…` → `RO-Crate`, `Fix & re-run` → `↺ Revert patch`), **`0` DiffGate console errors**.
    - Added root `vercel.json`, uploaded all 9 `GEMINI_API_KEY*` env vars securely to Vercel production, deployed, and verified live **`HTTP 200`** on both frontend & `/api/gemini` (`DIFFGATE_OK` via `gemini-3.5-flash-lite`). *(Live URL intentionally held back from GitHub README for now.)*
    - Centered `07` Card `1 · Pyodide Cold Boot` skeleton bars under the loading pill in both Paper and `web/src/styles.css`.
    - Added **`08 · Mobile — Desktop Only`** (`< 1024px`) in Paper & `web/` with DS v2.4 styling, vertical centering, and working **`Copy link for desktop`**.
    - Ran **`design-skill` 19-rule audit (`94/100`, `0` blockers, `0` critical)** and fixed all 4 warnings across Paper (`41` font-size updates) and `web/src/styles.css` (`sub-12px: 0`, `half-px: 0`, `outline:none: 0`, solid disabled state, token cleanup).
    - Moved **`✦ Explain`** above the fold beside `Checks | Diff | RO-Crate` tabs in both Paper `03` and `web/src/App.tsx`.
    - Replaced `examples/protein_panel.fasta` (+ synced `web/public/samples/`) with **8 verified, reviewed UniProtKB/Swiss-Prot sequences** fetched from `rest.uniprot.org` (CC BY 4.0) and added [`examples/SOURCES.md`](../examples/SOURCES.md).
    - Aligned `examples/proteingym_dms_sample.csv` & `examples/mutation_sft_sample.jsonl` to real reviewed UniProtKB/Swiss-Prot sequences (`P03452`, `P38398`, `P0DTC2`, `P04578`), replaced all 16 `DMS_score` / `DMS_score_bin` entries with **exact published ProteinGym assay measurements** from `OATML-Markslab/ProteinGym` (7 peer-reviewed studies documented in `examples/SOURCES.md`), added `examples/messy_upload_sample.tsv` (CRLF + tab-delimited), and attached automatic `sourceDataset`, `uniprotAccessions`, & `sourceUrl` provenance citations inside exported RO-Crate 1.1 receipts (`diffgate/core/rocrate.py`).
    - Added quiet **`↓ Export gate.json`** and **`>_ Copy CLI`** actions at the bottom of the `Protections` card (Paper `03` + `web/`).
    - Fixed `.check-row.is-pass` vertical centering (`align-items: center; margin-top: 0` on `.check-badge`) to match Paper `03` 1:1.
    - Fixed stale row-count flash when switching datasets (`report?.dataset_name === s.fileName` / `preview?.name === s.fileName`).
    - Logged Mobbin **Entry 17** (`Browserbase`, `Mintlify`, `v0`, `Devin`, `Cursor`, `Vercel`) and shipped 3 final zero-bloat visual refinements in Paper + `web/` (`main @ e9ada1d`): `Run ⌘↵` keycap, bordered diff hunk separator with chevron, and inline mono code pills in `Explain` findings.
    - Final Day 1 surface depth & polish pass across Paper (`03`, `06`) and `web/src/styles.css`: two-layer pane elevation, tactile primary/secondary button depth, recessed segmented tab track, subtle inset well depth on `.editor-shell` / `.diff-card` / `.crate-card`, and `tabular-nums` + ligatures off on hashes/deltas.
    - Late Day 1 UX & polish pass (synced across Paper `01`–`05`, `07`, `Typography & Components`, `Motion & Rive Micro-Interactions`, and `web/` `main @ 7e7699e`):
      - Switched **`DiffGate`** wordmark across all 11 Paper instances + `.brand` / `.mobile-gate-brand` to **`IBM Plex Sans` (`600`, `-0.025em`)** after comparing `Plus Jakarta Sans`, `Instrument Sans`, `IBM Plex Sans`, and `Geist` side by side.
      - Equalized vertical gap below `Checks | Diff | RO-Crate` to `12px` across all states & prevented `RO-Crate` header filename/key-count wrapping (`4b2bbeb`, `a631d1d`).
      - Added full-height left-pane `Protections` + `SHA` cold-boot skeleton (`1d92e27`, `a351501`) and wired `⌘+Enter` / `Ctrl+Enter` shortcut for `Run` (`983b9f6`).
      - Applied visual UX refinements `#1`, `#2`, `#3`, `#5` (`54b0a14`): `Protections` hit hierarchy + midline alignment, dimmed center editor during cold boot, quieter unchanged Diff context lines, neutral `Override…` button at rest.
      - Added Mobbin-informed micro-animations (`571e1cd`, `bd487c9`): directional `1.5s` skeleton shimmer, `180ms` sliding tab pill, `420ms` diff token settle, locked-width `Copy → Copied ✓` pop, `30ms` check-row stagger, `220ms` verdict cross-fade, `6px` slim scrollbars.
      - Added delta-based **center ↔ right split-pane resizer** (`min 460px` each, double-click reset) & tightened `Claimed summary` band to single-line auto-sizing (`70dbc54`).
      - Created matching **`1600×900` X / Twitter cards for Days 2–10** in Paper (completing the full Day 1–10 build-in-public card set using DS v2.4, embedded real UI snippets, and the `IBM Plex Sans` `DiffGate` wordmark).
      - Reorganized the Paper `Stuff` page into **4 aligned, labeled rows** with high-contrast section headers (`01 · X / Twitter Posts (Days 1–10)`, `02 · UX Flow & Brand / Wordmark`, `03 · Design System (DS v2.4)` with **`DS 01`–`DS 06`**, `04 · UI Screens (01–06)` including `06 · Mobile — Desktop Only`).
      - Final Day 1 consistency & upload polish (`main @ 5628f16`): unified **`16px` left/right padding** (`a809fad`) and **`56px` top header bar height** (`2dc739e`) across all 3 panes (Paper `01`–`05` synced), added whisper top-to-bottom sheen on primary Botanical buttons (`#285540 → #234D39`, `a700e5f`), fixed local upload format labels (`TSV` / `JSONL` / `seqs`), prompt reset, and left-rail persistence (`1c2f600`, `01744db` — verified live with a real 6-protein UniProtKB oncology FASTA, `Verified` in `10ms`), and polished the **`Gemini API settings`** modal (`×` close, `Server proxy active` / `0 raw rows sent` strip, eye toggle, docked `60px` footer, `backdrop-filter: blur(2px)`, Paper `DS 05` synced).
    - Removed all clickable Paper URLs from README & docs (text-only) and attached sole production domain `diffgate-sci.vercel.app` on Vercel (intentionally not yet linked in `README.md`).

### Locked Decisions
- **Light mode** (**Pure Neutral Zinc DS v2.4**) — crisp scientific instrument, zero dashboard feel, zero thick left-border stripes.
- **3-pane layout** with soft rounded panes, whisper shadows, `10px` gutters, recessed `#fafafa` left rail (no multi-screen wizard).
- **Typefaces:** `IBM Plex Sans` (`600`, `-0.025em` wordmark) + `Plus Jakarta Sans` (`13–22px` balanced workbench scale) + `IBM Plex Mono` (`12px/18px` code, diffs, IDs, SHA-256, `tabular-nums`, ligatures off). Strict `12px` floor.
- **Brand Mark:** **`1A · Linked Hex Gate`** (geometric SVG vector, `16u` stroke matching `@phosphor-icons/react` `weight="regular"`, no genAI).
- **Motion:** Crisp CSS transitions (`120–160ms`, `cubic-bezier(0.2, 0, 0, 1)`); Rive state-machine spec ready for `gate-logo.riv`, `verdict-seal.riv`, `gemini-bridge.riv`, `dropzone-hex.riv` (`prefers-reduced-motion` static fallback).
- **FASTA `preserve_id_patterns`:** Default stays `[]` with explicit `"None active (e.g. SARS, HIV, IAV)"` placeholder.
- **Line wrap:** Diff `Wrap: On` by default; `transform.py` `Wrap` toggle supported with accurate line numbers.

### Current Uncommitted / Pending State
- Optional Rive `.riv` binary assets (`web/public/rive/`) not yet exported — CSS/SVG state-machine fallbacks active.
- `.env` configured locally (gitignored); Vercel production live with 9 `GEMINI_API_KEY*` secrets (live URL intentionally not yet linked in `README.md`).
- Next milestones: record ~2-min demo video, link live URL + demo in `README.md`, and flip repo **Private → Public** before **Jan 10, 2027**.

---

## Day 2 of 10 — Jan 2, 2027

### Goals
- Run live visual & 3-persona audience UX QA on production (`1440×900`, Chrome).
- Gather real external feedback from computational biologists, bioinformaticians, and data engineers.
- Close high-signal gaps without adding UI clutter or dashboards.

### Completed
- **Live QA & 3-Persona UX Test ([`docs/ux-testing.md`](./ux-testing.md)):**
  - Verified Computational Biologist (ProteinGym DMS silent-failure triage), ML Data Engineer (zero-trust `Explain`, `raw_dataset_bytes_sent: 0`, `Override…`, `Demo: Clean` + `⌘↵`), and Bioinformatician (`Protein Panel` idle state, `Protections` `Edit`, `Export gate.json`, `Copy CLI`) with **`0` DiffGate console errors**.
  - Fixed instruction box spacing (`df5f62c`, Paper `01` & `03` synced).
  - Removed muted `Checks | Diff | RO-Crate` tabs from empty idle right-pane header (`39a278f`, Paper `01` synced).
  - Tightened left-pane vertical rhythm so `DMS_score_bin` sits above the fold at `1440×900` and wrapped API key modal password input in `<form onSubmit>` (`618c2e3`).
  - Pinned **`Reset` + `Apply & verify`** in the sticky bar during `Edit` mode and added **`Dropped (N)`** filter toggle beside `Wrap` in the `Diff` tab (`08cfae0`, Paper `04` synced).
  - Added `Desktop UI` screenshot grid to `README.md` with URL-encoded paths, left-aligned table headers, and full-width `05` (`af66cf4`, `8641da2`, `0341086`).
- **External User Feedback & Fixes:**
  - **dev.to (production data engineering):** Validated *"the agent grades its own homework"* and browser-local WASM execution. Flagged two gaps:
    - *Gap #1 — Fixed (`006d6df`):* Exported `ro-crate-metadata.json` now includes **`evaluatedRules`** (all 12 core rules with `pass` / `fail` / `warn` + `violationCount`) and **`numericStats`**.
    - *Gap #2 — Fingerprints shipped (`23605ce`):* Added **`p25`**, **`p75`**, **`null_rate`** to numeric stats and **`categoricalStats`** (`top_k` counts for low-cardinality columns) inside `ro-crate-metadata.json` (**`13/13` core tests passing**, zero new UI). User-declared tolerance bands remain on the v2 roadmap.
  - **Reddit (`Deto`, PhD | Industry):**
    - `r/bioinformatics` messaging lesson: lead with the **concrete failure** (*"AI script exits 0 but silently drops 6 viral rows and flips a label"*), not abstract framing (*"trust and control"*).
    - `r/bioinformaticstools` workflow/spec objection: emphasize **`diffgate` CLI & MCP server** (`diffgate lock`, `diffgate run`, `diffgate mcp`) first and frame the browser UI as a zero-install sandbox; highlight **auto-generated safe defaults** (no manual spec required to start).
    - Channel note: `r/bioinformatics` Rule 4 prohibits AI posts; target **`r/bioinformaticstools`** for future outreach.
- Logged full QA & external feedback in `docs/ux-testing.md` (`5f6ffeb`, `3861fc4`, `c0605a1`, `92ae210`).
- **Discord DM (`mariya6028`, Data Engineer & Bioinformatician):** Asked *"why do I need this tool?"* right after reading the README. Confirmed the same pattern as Deto: lead with the plain **pre-commit check for datasets** analogy and an honest *"skip it if you write every script by hand"* filter.
- **Automated CLI & Unit Self-Test:** Re-verified `13/13` unit tests, `diffgate lock` across all 4 formats (`CSV`, `TSV`, `FASTA`, `JSONL`), `diffgate run` rogue (`exit 2`, output blocked, RO-Crate includes `evaluatedRules`, `numericStats`, `categoricalStats`), clean (`exit 0`, output written), signed override (`exit 0`, reason recorded in RO-Crate), and clean `diffgate mcp` missing-dependency message (`mcp` extra not installed in system Python).
- **README & Positioning Update (`3bf962b`, `5372538`):** Rewrote the top of `README.md` into 3 plain-English bullets (*Pre-commit check for datasets when AI agents edit your files* + honest *who it's for* filter) and moved `Deadline Jan 10, 2027 · MIT License` to its own line. Recorded Day 1 Assumption vs. Day 2 Refined Answer table in [`docs/ux-research.md`](./ux-research.md).
- **X / Twitter Visual Cards (Paper):** Upgraded Days 2–10 to visual-heavy `1600×900` layouts, embedded the real `06 · Mobile — Desktop Only` screen inside **Day 8**, centered **Day 10** as a keynote launch slide, and replaced bordered pill + top-right headers with quiet plain labels across all **Days 2–10**.
- **Demo Video Recorded & Published (`1:36`, `1920×1060`):** Recorded live Whale UI + working Terminal `exit code 2` pickup clip, edited via `ffmpeg` + Pillow (opening cough trimmed, `afftdn` noise reduction + `-14 LUFS`, smooth `0.6s` cosine-eased zooms, animated DS v2.4 dark Zinc subtitle pills, edge-to-edge crop). Uploaded to YouTube (`https://www.youtube.com/watch?v=5thfo89ZQTg`) and linked alongside the live sandbox (`https://diffgate-sci.vercel.app/`) in `README.md`.
- **Davi First-Impression UX Test & Fixes (`7de4bf7`, `2950b23`, `1ceee9e`, Paper `01`–`05` synced):** Renamed `Protections` → **`Gate checks`** with `12px` subtitle (`Post-run · blocks export`), widened left rail across `web/` (`260px` → `280px`) and all 5 Paper screens (`274px`), dropped redundant pencil icon on `Edit ⌄`, added **`Demo ran · exit 0`** cue on the auto-run `Blocked` verdict line, and added a quiet **`?` About** popover beside `API key` (`81.99 KB` JS gz · `8.67 KB` CSS gz). Re-exported all 5 `@2x` screenshots into `assets/` and synced `README.md` + `docs/design-system.md` + `docs/ux-writing.md`.
- Verified **`diffgate` CLI** end-to-end (`python3 -m diffgate.cli.main lock` + `run` on rogue ProteinGym CSV → **`exit code 2`**, output safely blocked, RO-Crate exported; flags match `Copy CLI` verbatim).
- Mirrored final `web/` polish into Paper (`02` `#FAFAFA` `Reset` + `Apply & verify` bar; `03` tightened left-pane rhythm so `DMS_score_bin` fits above the fold) — **`web/` and Paper now 1:1** — and refreshed all 5 `@2x` screenshots (`01`–`05`) in `assets/` + `README.md`.

### Pending / Next
- Quick manual spot-check on the center ↔ right split-pane resizer drag + double-click reset.
- Gather additional real-user reactions from `r/bioinformaticstools`, Discord/Slack, and direct DMs using concrete-bug framing.
- Record ~2-min demo video (include a 15s `Copy CLI` → terminal `exit code 2` clip) and link live URL + demo in `README.md` before **Jan 10, 2027**. *(Repo flipped **Public** on Jan 2, 2027.)*

---

## Day 3 of 10 — Jan 3, 2027

### Goals
- Close remaining backend rigor gaps from real-world comparisons (Great Expectations / E2B) and `dev.to` Gap #2 **without** changing UI (keeping the recorded `1:36` demo video and README screenshots 100% accurate).

### Completed
- **Statistical tolerance bands (`stat_bounds`, closing `dev.to` Gap #2):** Added optional per-column `stat_bounds` (`min`, `max`, `max_null_rate_delta`, `max_mean_shift`, `max_std_ratio`) on `GateContract` (`diffgate/core/invariants.py`, `diffgate/core/verifier.py`) evaluated deterministically as blocking violations and logged inside `evaluatedRules` (`13` rules in `diffgate/core/rocrate.py`).
- **CLI/MCP subprocess isolation & timeout:** Upgraded `_execute_script_isolated` (`diffgate/cli/main.py`) to run user/agent `transform.py` inside an isolated child subprocess with stripped environment (zero `GEMINI_API_KEY` or secret env leakage) and configurable **`--timeout`** (default `30s`).
- **Git pre-commit hook (`diffgate init`):** Added `diffgate init` (`--repo-dir`, `--force`) installing an executable `.git/hooks/pre-commit` script that verifies staged CSV/TSV/FASTA/JSONL files against `<file>.gate.json` contracts and blocks commits on violation (`exit 2`). Updated **Day 4** card in Paper (`GIT HOOK / CI` → `diffgate init · run`).
- **Positive intent assertions (`expected_intent`, from `I'm Autumn` on Discord):** Added opt-in `expected_changed_columns` and `expected_stats` (`mean`, `std`, `min`, `max`, `median`, `tol`) on `GateContract` so DiffGate verifies both that nothing broke *and* that the intended edit actually took effect (`14` rules in `evaluatedRules`, zero UI change).
- **Tests & Sync:** Added unit tests for `stat_bounds`, subprocess timeout/env stripping, `diffgate init`, and `expected_intent` (`17/17` passing), synced `diffgate/core/` into `web/public/py/`, and updated `README.md` + `docs/ux-testing.md`.

---

## Remaining Days (Days 4–10)

| Day | Date | Planned Milestone |
|---|---|---|
| **Day 4** | Jan 4 | Reminder check on AccordLive model-boundary talking points; review any new user replies (`Mariya`, `Fang Wu`, `r/bioinformaticstools`). |
| **Day 5** | Jan 5 | Run `/design-skill` full 19-rule audit across the finished DS v2.4 web app and polish remaining details. |
| **Day 6** | Jan 6 | Deploy `web/` + `api/gemini.js` stateless proxy to public URL (Vercel / Cloudflare / Cloud Run) with single `GEMINI_API_KEY`. Test cold load & live Gemini calls. |
| **Day 7** | Jan 7 | Tighten README, architecture diagram, local CLI/MCP usage docs, and verify reproducibility (`pytest`, `npm run build`, smoke tests). |
| **Day 8** | Jan 8 | Record & edit ~2-min demo video (ProteinGym silent deletion catch → Explain → Gemini auto-fix → `PASS` → RO-Crate receipt). |
| **Day 9** | Jan 9 | Full dry-run judge walkthrough (incognito browser, fresh visitor flow, public repo checks, no secrets leaked). |
| **Day 10** | Jan 10 | Flip `Ashutos1997/diffgate` **Private → Public**, finalize submission copy, submit before **11:59 PM PT / Jan 11 1:29 PM IST**. |
