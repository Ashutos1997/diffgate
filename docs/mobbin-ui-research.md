# DiffGate — Mobbin & UI Layout Research Log

Persistent log of Mobbin screen research, structural patterns, layout architecture options, and Paper canvas iterations for **DiffGate**.  
**Rule:** Structure & hierarchy from Mobbin only — never copy light/dark themes, brand palettes, or dashboard KPI cards.

---

## Log Entry 1 — Jan 1, 2027 · From-Scratch Layout Exploration

### Core Realization
In DiffGate, **the AI writes `transform.py`**, while the researcher's real job is **verifying what changed in wide scientific datasets (ProteinGym DMS CSV, FASTA, SFT JSONL) and deciding pass/block**.  
Squeezing *files*, *code editor*, *diff*, and *violations* into 3 narrow vertical columns clips every surface horizontally.

---

### Mobbin Screens Inspected (Verified Views)

| App | Surface / Pattern | Mobbin Link | Take (Structure) | Leave (Look / Noise) |
|---|---|---|---|---|
| **PlanetScale** | Branches / Schema Diff | [View on Mobbin](https://mobbin.com/screens/266ac9d3-7e99-4344-8d7a-08ed53dc9fcb?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Wide hero diff column** (~70%) with `Changes only` filter + **narrow right status/safety rail** (~28%) showing protection toggle (`Safe migrations`) and action CTA. Closest structural twin to DiffGate. | Light theme, right-rail stat boxes (avoid dashboard KPI cards) |
| **Railway** | Failed Deployment Diagnosis | [View on Mobbin](https://mobbin.com/screens/a772bb45-e352-4362-bcb6-48ba146bd3e9?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Vertical step timeline** connecting passed checks (`✓`), failed checks (`×`) with inline red error evidence, and an **inline AI Diagnosis node** with one primary fix button. | Purple accents, graph canvas on left |
| **Devin** | PR Review / Diff | [View on Mobbin](https://mobbin.com/screens/e48cb198-fd26-4a92-b17a-a988aa5cbef8?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Side-by-side diff with **inline changed-token highlighting** inside red/green lines; right-rail **AI analysis + Auto-fix** action block separated from diff content. | Light theme, PR reviewers/assignees/labels metadata |
| **Neon** | Schema Diff | [View on Mobbin](https://mobbin.com/screens/5fb28d4d-e574-43e5-9ea4-79cbee893e0f?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Explicit **`Base → Compare`** version header bar above the diff; inline changed-token emphasis inside wide lines. | Light modal theme, DB branching sidebar |
| **Graphite** | Dark Editor | [View on Mobbin](https://mobbin.com/screens/c450a8b2-7986-4be5-bd77-abf387bde25f?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Inset dark rounded workspace, crisp syntax-highlighted code editor, secondary vs. primary button separation. | Agent chat panel |
| **Graphite** | Light PR Review | [View on Mobbin](https://mobbin.com/screens/b16e3604-0116-4db7-8fbe-effb138c49d6?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Clean header grouping (`Review changes` secondary vs. `Publish` primary) and `Compare Base → v1` dropdown. | Light theme, comment composer |
| **Bolt.new** | Dark IDE | [View on Mobbin](https://mobbin.com/screens/38707e43-1f98-49b6-9d21-7c607db610d3?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Inset rounded panes on dark canvas, **segmented pill tabs** (`Code | Preview`), distinct bottom **`Terminal` header bar**. | Left chat prompt sidebar |
| **Vercel** | Build Logs | [View on Mobbin](https://mobbin.com/screens/50a79ff4-37c0-4a9b-8df3-29599652a9fb?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Full-width collapsible **run-inspector accordions** (`Build Logs`, `Deployment Summary`, `Deployment Checks`) with inline red/amber log rows. | Light theme, bottom analytics upsell cards |
| **Render** | Events / Live Logs | [View on Mobbin](https://mobbin.com/screens/62f551b7-4ac6-412c-9b3a-36390c2ae9e7?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Compact single-column service header + high-contrast dark terminal log block with status pill. | Sidebar nav |
| **GitHub** | PR Merge Checks | [View on Mobbin](https://mobbin.com/screens/0ebb4734-7d5b-44e7-b788-7b003c5a9b17?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Clean PR summary table + branch/merge action bar at bottom of the review flow. | Full GitHub repo chrome |
| **Supabase** | Table Editor | [View on Mobbin](https://mobbin.com/screens/d3b6831e-f216-43b7-a103-09af362e2bfd?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Compact breadcrumb header (`Project / Branch / Table`) + column type tags (`int8`, `timestamptz`) for scannable tabular data. | Full DB admin chrome |
| **GitLab** | Commit Diff | [View on Mobbin](https://mobbin.com/screens/5dc51455-c50f-403e-a5bf-ca8e432784b4?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Explicit `Inline | Side-by-side` diff toggle and `Show whitespace` control above the diff. | Left enterprise nav |

---

### 3 Candidate Layout Architectures (From Scratch)

#### Direction A — Hero Review + Right Gate Rail *(Recommended)*
- **Anchors:** PlanetScale Branches + GitHub PR + Devin PR
- **Structure:**
  - Compact top bar (`Dataset switcher dropdown`, `Base 058b2a → Sandbox ae0053`, `Run Rogue / Clean / Gemini`)
  - **70% Wide Hero Canvas:** Segmented tabs (`Violations Timeline`, `Diff`, `transform.py`, `RO-Crate`)
  - **30% Narrow Right Gate Rail:** `COMMIT BLOCKED` / `GATE PASS` verdict, SHA-256 lock, active contract chips (`DMS_score_bin` highlighted red when violated), `Reject & Auto-Fix` / `Force Approve` / `Export`
- **Pros:** 2× wider reading room for CSV/FASTA/SFT diffs; judges grasp `BLOCKED` in 2s; keeps zero dashboard clutter.
- **Tradeoff:** `transform.py` lives one tab away instead of always visible.

#### Direction B — Vertical Run Inspector (Accordions)
- **Anchors:** Vercel Build Logs + Render Events
- **Structure:** Single full-width vertical column with collapsible sections: `1. Blocking Violations (6)` → `2. Unified Diff` → `3. transform.py` → `4. Sandbox Logs` → `5. RO-Crate Receipt`.
- **Pros:** Linear CI-log mental model; best for narrow/mobile viewports.
- **Tradeoff:** More vertical scrolling on desktop; harder to keep the gate verdict visible simultaneously without a sticky bar.

#### Direction C — Split Diff + Diagnosis Drawer (No Left Rail)
- **Anchors:** Railway Diagnosis + Neon Schema Diff
- **Structure:** Top dropdown replaces left rail. **60% Wide Side-by-Side Diff** (`Base` vs `Sandbox` with inline changed-token highlights) + **40% Right Timeline Drawer** (`✓` / `×` checks + inline `Gemini Diagnosis & Repair`).
- **Pros:** Shows diff AND violations simultaneously at generous width.
- **Tradeoff:** Contract rule toggles & dataset hashlock move into a compact popover or top drawer; `transform.py` lives in a tab/toggle.

---

### Paper Canvas Log
- **Active file:** `Diffgate — Base UI`
- **Artboard 1 (`a1`):** `DiffGate — Blocked (Railway + Graphite + Devin)` — `1440×900` dark 3-pane evolution with `Base → Sandbox` header chip, chip-based contract tags, red-flagged `AGENT CLAIMED SUMMARY`, `SANDBOX CONSOLE` header strip, and **Railway-style Verification Timeline**.
  - *Note:* Left code gutter numbers (`1–17`) sit slightly tighter vertically than the code's line height; fix when porting or iterating.
- **Next step:** Pick **Direction A**, **B**, or **C** to build as Artboard 2 on Paper and compare side-by-side against `a1`.

---

## Log Entry 2 — Jan 1, 2027 · Direction Locked: Light Mode + Clean Direction A

### User Direction
- **"Easy to understand and clean UI, and let's go w/ light mode."**

### Decisions Applied
- **Layout:** **Direction A — Hero Review + Right Gate Rail** (anchored on PlanetScale Branches + GitHub PR + Devin PR + Railway vertical diagnosis timeline).
- **Theme:** Crisp light mode (`#f7f8fa` canvas, `#ffffff` cards, `#e2e6ee` borders, `#0f172a` primary text, `#475569` secondary, semantic red `#b91c1c` / green `#15803d` / blue `#1d4ed8`).
- **Plain-language copy:** Lead with *what actually happened* (`6 viral assay rows disappeared`, `TP53 V157F label changed 0 → 1`) rather than raw rule IDs alone; keep exact rule IDs as subtle monospace tags for power users.
- **Paper Artboard 2:** `DiffGate — Light Mode (Direction A)` (`1440×900`) on `Diffgate — Base UI`.

---

## Log Entry 3 — Jan 1, 2027 · Clean Restart From 0 (Light Mode Minimal)

### Locked Approach
- **Sequence:** `01 · Flow & Foundations` → `02 · Landing / Upload State` → core review screens one by one.
- **Visual Tone:** Light mode, minimal clean (Linear / PlanetScale / Vercel light inspiration — `#f8f9fb` canvas, `#ffffff` surfaces, `#e5e7eb` hairlines, `#111827` primary ink, `#4b5563` secondary, `#6b7280` muted, semantic red `#b91c1c` / green `#15803d` / blue `#1d4ed8`).
- **Artboards created on `Diffgate — Base UI`:**
  - `01 · Flow & Foundations` (`1440×900`)
  - `02 · Landing / Upload State` (`1440×900`)

---

## Log Entry 4 — Jan 1, 2027 · Anti-Dashboard Tool Research (Notebook / Redline / Diff)

### Hackathon Constraint Re-Verified
- Explicit rubric rule: **"Any project where a dashboard is the main feature."**
- Even without charts, stacked white sidebar metric cards (`16 records / 10 records`) can feel dashboard-like.

### New Mobbin Screens Inspected (Verified Views)

| App | Pattern | Mobbin Link | Anti-Dashboard Lesson |
|---|---|---|---|
| **Hex** | Scientific Notebook (Light) | [View on Mobbin](https://mobbin.com/screens/e1a05a81-38e2-407a-92df-a52dab44e4cc?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Single flat white sheet** — title, brief prose, code cell, and data pill output flow top-to-bottom. Zero floating KPI cards. |
| **Rows** | Sheet + Version History | [View on Mobbin](https://mobbin.com/screens/36029277-b374-4662-9b4c-b292e8f0adb0?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Flat data view on white paper + hairline vertical **Version history** rail (plain timestamps + 1 bottom CTA). Calm, document-like. |
| **Graphite** | Minimal Light Diff | [View on Mobbin](https://mobbin.com/screens/5dfd7106-acf3-4654-a28e-b3c4a9f86756?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Single full-width diff block with `Compare Base → v1` header and **Review / Decision box directly below the diff** — no right-rail card stack. |
| **Modal** | Compute Notebook | [View on Mobbin](https://mobbin.com/screens/1dad447b-fc5c-42e5-aa1a-e8e849e1b19f?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Prose intro cell + runnable Python code cell flow (note: dark mode + compute sidebar left out). |
| **Databricks** | Simple Notebook | [View on Mobbin](https://mobbin.com/screens/da82ad5a-81ce-421f-80d4-851c71cd4d80?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Markdown narrative → Python cell → compact row preview inline directly under the cell. |

### Resulting Anti-Dashboard Formula for DiffGate
1. **Single flat document canvas** (like Hex / Graphite / Rows) — hairline `1px` rules instead of floating rounded white cards.
2. **Reading order matches the real scientific workflow:**
   - Dataset & lock header (`proteingym_dms_sample.csv · Base 058b2a → Sandbox ae0053`)
   - **Step 1: What the script claimed** (quoted text)
   - **Step 2: `transform.py` cell** (collapsible or compact syntax-highlighted Python cell)
   - **Step 3: Actual Diff & Redline** (full-width diff with inline token highlight `0 → 1`)
   - **Step 4: Gate Decision & Resolution** (directly *below* the diff, like Graphite — `Fix with Gemini`, `Override with reason…`, `Export RO-Crate receipt`)
3. **Zero KPI tiles, zero right-sidebar card stack.**

---

## Log Entry 5 — Jan 1, 2027 · `03 · Proof Sheet (Warm Lab Paper)`

- **Artboard:** `03 · Proof Sheet (Warm Lab Paper)` on `Diffgate — Base UI`.
- **Typeface pairing:** `Newsreader` (verdict/editorial headlines) + `IBM Plex Sans` (UI/prose) + `IBM Plex Mono` (hashes, Python, diffs, IDs).
- **Palette:** Warm paper `#faf9f6`, subtle band `#f2f0eb`, ink `#18181b`, muted `#52525b`, steel blue `#1e3a5f`, crimson `#991b1b`, pine `#166534`, hairline `#e4e0d8`.
- **Structure:** Zero floating cards, zero right sidebar of KPI tiles — one centered `920px` scientific manuscript flow: Verdict + struck-through Claim vs. Verified Diff → `01 · Automatic Checks` → `02 · Redline Diff` → `03 · Executed Script` → `Resolve before exporting`.

---

## Log Entry 6 — Jan 1, 2027 · Serif + Light Mode Reading & Review Tools (`Source Serif 4` + `IBM Plex Mono`)

### Typeface Locked
- **Reading / Prose / Headings / UI:** `Source Serif 4`
- **Code / Diffs / IDs / Hashes:** `IBM Plex Mono` (`tabular-nums`, ligatures off)

### Mobbin Screens Inspected (Verified Views)

| App | Surface / Pattern | Mobbin Link | Take (Structure & Typography) | Leave |
|---|---|---|---|---|
| **Matter** | Reading / Transcript View | [View on Mobbin](https://mobbin.com/screens/93dc0dbd-a31c-4720-ae35-43112a852628?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Single centered reading column** (~65ch measure), generous line height on serif body copy, minimal underline tabs (`Transcript | Video`), tiny quiet icon rail on far left. Zero card noise. | Video embed |
| **Substack** | Editorial Article | [View on Mobbin](https://mobbin.com/screens/ead3cbe7-4562-452b-a96c-69c20066bae7?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Serif body prose paired with quiet uppercase metadata lines, generous vertical rhythm, thin single-pixel divider below header. | Social buttons (like/comment/share) |
| **Pi** | Warm Paper AI Response | [View on Mobbin](https://mobbin.com/screens/32d67f3c-2351-4105-9170-93fae049ecbe?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Warm off-white paper canvas + dark serif AI prose** feels calm, legible, and trustworthy instead of harsh SaaS blue. | Chat composer / sidebar history |
| **Dovetail** | Document Highlight Review | [View on Mobbin](https://mobbin.com/screens/abdf4ebd-5263-430b-b01e-a5ba9f2b9825?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Inline highlighted spans** linked to a quiet **`Accept` / `Reject` review drawer** — great model for `Override` vs. `Reject & Auto-Fix` on exact flagged claims/rows. | Multi-highlight research tags |
| **Spellbook** | Legal Document Review | [View on Mobbin](https://mobbin.com/screens/251d519e-d44b-41c7-842f-21ed202279b0?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Primary serif document stays center stage**, paired with compact review summary and quiet privacy line at the bottom (`Your data is secure and private`). | Word-processor ribbon toolbar |

### Synthesis (Before Building)
- **Reading measure:** Keep prose & verdict explanations around `62–72ch` with generous line height (`1.55–1.65`) — breaks wide only for the **diff / code** block so CSV/FASTA/JSONL rows stay legible.
- **Typography scale:** `Source Serif 4` at `15–16px` for body/claims/explanations (never tiny `11px` serif), `IBM Plex Mono` at `12–13px` for exact IDs, diffs, hashes, and status labels (`PASS` / `BLOCK`).
- **Action pattern:** Borrow **Dovetail's inline highlight + `Accept / Reject`** logic so users review **specific violations** directly in context instead of scanning a dashboard.

---

## Log Entry 7 — Jan 1, 2027 · Final 3-Pane Pi × Spellbook Remake on Paper

- **Decision:** Keep the **3-pane layout** (zero wizard waiting for researchers/judges) styled completely in **Pi × Spellbook** (`Parchment #f7f4ee`, `Sheet #fdfcfa`, `Code Band #ede8de`, `Hairline #e2ddd3`, `Ink #1c1917`, `Botanical #2d5a43`, `Redline #991b1b`, `Amber #92400e`, `Source Serif 4` + `IBM Plex Mono`).
- **Artboards rebuilt from scratch on `UI` (`Pa4`):**
  1. `01 · 3-Pane Idle (Locked)`
  2. `02 · 3-Pane BLOCKED (Proof & Checks)`
  3. `03 · 3-Pane BLOCKED (Redline Diff)`
  4. `04 · 3-Pane PASS & RO-Crate`
  5. `05 · 3-Pane Override & Exec Error`
- **Next step:** Port this exact **3-pane Warm Parchment / Pi × Spellbook** UI into `web/src/` (including Google Fonts `Source Serif 4` + `IBM Plex Mono`), verify `npm run build`, and test live at `http://localhost:5173/`.

---

## Log Entry 8 — Jan 1, 2027 · De-Vibe-Coding Audit & High-Craft Mobbin References

### What Currently Reads "Vibe Coded" in Our 3-Pane Paper Mockups
1. **ASCII / text-glyph chrome (`×`, `✓`, `☑`, `●`, `|`, `▾`):** Real shipped tools use crisp `1px–1.5px` stroke icons (`lucide` / SVG), real circular status rings, and real checkbox controls — never Unicode characters pretending to be icons.
2. **Repeated ALL-CAPS monospace eyebrows everywhere:** `DATASETS`, `GATE CONTRACT`, `TRANSFORM.PY (SANDBOX)`, `AGENT CLAIMED SUMMARY`, `PYODIDE CONSOLE`, `DETERMINISTIC CHECKS (ZERO LLM)` all shouting at the exact same weight/size flattens visual hierarchy.
3. **Heavy solid-filled colored banners & chip soup:** Putting 10 bordered pill chips in the left rail plus a full-bleed tinted header banner in the right pane feels loud and template-generated.
4. **4 competing buttons at the top of the center pane:** `Run rogue demo`, `Run clean`, `Generate`, `Run` all sitting next to each other with equal height/weight (red, green, white, botanical) makes the eye bounce with no clear primary action.
5. **Box-inside-box borders on every line:** Nested `1px` borders around the prompt, code editor, console, diff, tabs, and dataset items create visual static instead of calm spacing & hairline hierarchy.
6. **Raw wordy status labels:** `● COMMIT BLOCKED · 6 VIOLATIONS · Δrows=-6` jams 3 different metrics into one line instead of separating a quiet status chip from a clean metric count (`-6 +0`).

### Verified High-Craft Mobbin References

| App | Surface / Pattern | Mobbin Link | Specific Craft Upgrade to Borrow |
|---|---|---|---|
| **Cofounder** | 2/3-Pane Agent Workspace & Diff | [View on Mobbin](https://mobbin.com/screens/c50251b3-860c-4f81-be1d-2795eae0182b?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Quiet neutral chrome** around code/diff (`-2 +3` tiny right-aligned counts), **single focused dark primary button** (`Open PR` → our `Run` / `Fix & re-run`), crisp sentence-case section titles (`What shipped`, `Verified`) instead of shouting uppercase labels. |
| **Gemini Notebook** | 3-Pane Sources / Synthesis / Note | [View on Mobbin](https://mobbin.com/screens/b04a5ae1-18f3-4d3b-aa51-a4e434b7c862?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Three calm, generously padded panes** with **tiny rounded-square soft gutters**, sentence-case headers (`Sources`, `Chat`, `Studio > Note`), subtle native checkboxes on the left, and **quiet collapse icons** instead of heavy borders. |
| **incident.io** | Verification Checklist | [View on Mobbin](https://mobbin.com/screens/924daa06-fe4a-4950-85ff-182db8b8e99b?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Crisp soft-tinted square icon badges** (subtle green check / subtle gray `×`) inside clean hairline rows, light neutral section divider bands (`Documenting`, `Reviewing`), zero shouting red boxes. |
| **Slite** | Verified Document Header | [View on Mobbin](https://mobbin.com/screens/f715d167-149a-4ba4-b99f-677e0225b86b?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Tiny subtle `Verified` pill** above a bold, clean title — quiet breadcrumb path (`Design / Design review template`) instead of pipe-separated text. |
| **Elicit** | Scientific Research Entry | [View on Mobbin](https://mobbin.com/screens/7d4f73fc-4455-44bc-9e07-76d253669300?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Restrained, calm whitespace** and muted single-accent palette — looks like a real research instrument, zero hype/template clutter. |

### 6 Concrete De-Vibe-Coding Rules for Our Next Paper Pass
1. **Replace every ASCII symbol** (`×`, `✓`, `☑`, `●`, `|`) with crisp `14px` SVG stroke icons & subtle square status marks (like `incident.io`).
2. **Switch section headers to sentence case** (`Datasets`, `Protections`, `Checks`, `Claim vs. diff`) — reserve ALL-CAPS mono strictly for rare tiny metadata (`PASS` / `BLOCK`).
3. **One clear primary action per pane:** Collapse `Run rogue demo` / `Run clean` into quiet ghost/text triggers (or a single `Demo preset ▾` menu), leaving one clear **Run** button.
4. **Replace chip soup with quiet inline lists:** Show `protected_subsets` as clean comma-separated mono text (highlighting only violated items in red with a subtle underline/tint).
5. **Drop nested borders:** Use whitespace + subtle surface tonal shifts (`#f7f4ee` → `#fdfcfa` → `#ede8de`) and single-axis hairlines like **Gemini Notebook** & **Cofounder**.
6. **Split status from counts:** Use a tiny `Blocked` pill on the left and quiet `-6 rows` / `+0` counters on the right (like **Cofounder**'s `-2 +3`).

---

## Log Entry 9 — Jan 1, 2027 · Design System v2.0 (Warm Archival Palette & WCAG 2.2 Audit)

- **Artboard:** `DiffGate — Design System v2.0 (WCAG Verified)` on `Design System` (`Pa3`).
- **WCAG Bugs Caught & Fixed:**
  - `#a8a29e` on `#fdfcfa` / `#f7f4ee` was **2.30:1 – 2.46:1 (`FAIL`)** → replaced with **`#686058` (`5.15:1 – 6.07:1 AA`)**.
  - `#78716c` on `#f2eee6` / `#f7f4ee` was **4.15:1 – 4.37:1 (`AA-LG` only)** → replaced with **`#686058` (`AA`)** and **`#575049` (`6.61:1 – 7.80:1 AAA`)**.
- **Color Upgrades (Tailwind defaults → harmonized warm archival tints):**
  - **Surfaces:** Canvas `#efeae0`, Code band `#f6f2ea`, Sheet `#fffdf9`, Hairline `#e2dcd0`
  - **Inks:** Ink `#1a1714` (**17.57:1 AAA**), Body `#3f3a34` (**11.08:1 AAA**), Secondary `#575049` (**7.80:1 AAA**), Muted `#686058` (**5.53:1 AA**)
  - **Botanical & Soft Sage:** `#234d39` (**9.43:1 AAA**) / `#e4f0e7` (pass `#1d5634`, **7.36:1 AAA**)
  - **Oxblood & Soft Rose:** `#8e2420` (**8.53:1 AAA** on sheet, **7.19:1 AAA** on `#f8e6e4`) / Deep Rose `#efd1cd` (**7.21:1 AAA** with `#7c1c18`)
  - **Raw Umber & Soft Ochre:** `#7f430b` (**6.56:1 AA** on `#f7ebd4`)

---

## Log Entry 10 — Jan 1, 2027 · DS v2.1 (Even-Number Spacing & ≥12px Type Scale)

- **Applied across all 10 artboards** in `UI` (`Pa1`) (1 UX Flow + 3 DS sheets + 6 UI screens).
- **Typeface Lock:** **`Plus Jakarta Sans`** (headings, reading & UI) + **`IBM Plex Mono`** (code, diffs, IDs, SHA-256, technical specs). Replaced all `Source Serif 4` and `Inter` nodes (228 nodes; verified `fontFamilies: ["IBM Plex Mono", "Plus Jakarta Sans"]`).
- **Buttons & Interactive States:** Added 6 variants (**Primary**, **Secondary**, **Ghost / Text**, **Destructive**, **Destructive Text**, **AI Helper**) × 6 states (**Normal**, **Hover**, **Pressed**, **Focus-visible**, **Disabled**, **Loading**). All enabled states AAA (`7.80:1 – 17.57:1`), disabled AA (`4.87:1 – 5.53:1`).
- **Font Size System (even integers, strict `12px` floor, 4px line-height grid):**
  - `12px / 16px` (`--text-xs`): micro metadata, SHA-256 hashes, dataset captions, row numbers, status pills, small tags. *(Upgraded all 57 sub-12px nodes: `10.5px`, `11px`, `11.5px` → `12px`, plus `12.5px` → `12px`.)*
  - `14px / 20px` (`--text-sm`): UI controls, sidebar items, contract rules, `transform.py` code lines, tabs, body prose, claimed summary. *(Normalized `13px`, `13.5px`, `14.5px` → `14px`.)*
  - `16px / 24px` (`--text-base`): lead copy and prominent statements. *(Normalized `15px` → `16px`.)*
  - `18px / 24px` (`--text-lg`): brand mark & modal/pane titles.
  - `22px / 28px` (`--text-xl`): sub-state card headings.
  - `24px / 32px` (`--text-2xl`): verdict headlines (`PASS` / `BLOCKED`).
  - `28px / 36px` (`--text-3xl`): idle hero heading.
- **Even-Number Spacing & Radius System (`2px` base grid):**
  - Allowed tokens: `2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 40` px.
  - Normalized across `gap` (41 nodes), `padding-block` (45 nodes), `padding-inline` (31 nodes), and `border-radius` (18 nodes: `5px` → `4px`, `7px` → `8px`).

---

## Log Entry 11 — Jan 1, 2027 · Left Panel Separation & Diff Craft (Mobbin Pass)

**Goal:** Fix visual blending in the left panel (`Datasets` / `Protections` / `SHA-256`) and sharpen diff scannability without adding dashboard clutter.

| App | Pattern | Mobbin Link | Specific Upgrade to Borrow |
|---|---|---|---|
| **Graphite** | Code Review Sidebar | [View on Mobbin](https://mobbin.com/screens/b16e3604-0116-4db7-8fbe-effb138c49d6?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **File-type icon + right-aligned delta (`+30`)** on crisp active row pill; quiet separation from the main diff sheet. |
| **GitLab** | Commit Diff Sidebar | [View on Mobbin](https://mobbin.com/screens/95e376da-81cd-465c-a99b-a0051f9a2baf?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Collapsible section headers with trailing carets** + full-width hairline dividers and crisp active bar indicator. |
| **Superhuman Docs** | 3-Pane Workspace | [View on Mobbin](https://mobbin.com/screens/d972ff42-e828-44eb-a6c0-1b66ceccacde?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Slightly recessed left rail**, generous vertical air between groups, and **metadata pinned to the bottom edge** above a hairline. |
| **Mistral AI** | Split Workspace | [View on Mobbin](https://mobbin.com/screens/76e16697-0e20-4bfc-8162-e93d6f1fc8ff?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Clear section header (`Projects +`) + bottom-pinned utility footer**, keeping the middle sidebar uncluttered. |
| **Mintlify** | Files + Side Diff | [View on Mobbin](https://mobbin.com/screens/75a194a1-ad5f-44e0-b8eb-6f78bd5598ee?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Distinct per-format file icons** in the sidebar list + **crisp `2px` vertical accent bar** (`#8e2420` / `#1d5634`) on changed diff lines. |

### 5 Concrete Upgrades for DiffGate
1. **Recess the left panel surface** (`#f6f2ea` instead of `#fffdf9`) so `transform.py` and the review pane sit clearly forward.
2. **Give `Datasets` and `Protections` distinct visual containers:** keep `Datasets` directly on the recessed rail, and wrap `Protections` in a crisp inset `#fffdf9` card (hairline `#e2dcd0`, `r: 8px`) OR separate with a full-bleed hairline + collapsible `CaretDown` header.
3. **Add `16px` Phosphor file-format icons** on each dataset row (`Table` for CSV, `Dna` for FASTA, `BracketsCurly` for JSONL) for instant scan separation.
4. **Pin `Input SHA-256` to the bottom edge** of the left pane (`Lock` icon + truncated hash + `Copy` icon) above a subtle top hairline—matching Superhuman Docs & Mistral AI.
5. **Add `2px` vertical accent bars** on changed diff lines (`#8e2420` for `-`, `#1d5634` for `+`) inside the `Diff` tab, matching Mintlify.

---

## Log Entry 12 — Jan 1, 2027 · Brand Mark & Icon Research (Non-Literal Craft)

| App | Mark Archetype | Mobbin Link | Takeaway for DiffGate |
|---|---|---|---|
| **Devin** | Interlocking hex/node cluster | [View on Mobbin](https://mobbin.com/screens/1470652e-dd93-4a2d-b854-f14cfd053de2?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Sculptural, non-literal molecule/graph silhouette** works both at `16px` and as a large hero mark. |
| **Slite** | Tilted broken loop + 2 dots | [View on Mobbin](https://mobbin.com/screens/9449a415-ee2e-4234-9106-f9f19431c34b?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **One unforgettable gesture** (intentional gaps/breaks) feels warm and hand-crafted — not a generic toolbar icon. |
| **Hex** | Clean geometric monogram | [View on Mobbin](https://mobbin.com/screens/42861185-e015-4547-9e6b-7cc04685bf2e?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Strong silhouette that survives inside a tiny monochrome favicon. |
| **Fabric** | Calm monoline UI icons | [View on Mobbin](https://mobbin.com/screens/71e6c260-cd10-4c10-a1c3-b26ca23abd82?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Keep **all UI icons calm single-weight monoline** so the **brand mark carries personality**. |

### Key Insight
Earlier logo drafts felt like **toolbar symbols** (literal `+`/`−` inside boxes). Strong dev/science marks use **one abstract, sculptural gesture** without literal UI glyphs.

---

## Log Entry 13 — Jan 1, 2027 · Near-White Light Mode Palette Research

| App | Link | Neutral Surface Recipe | Why It Beats Heavy Warm Parchment |
|---|---|---|---|
| **Google AI Studio** | [View on Mobbin](https://mobbin.com/screens/db4fa87a-8ca6-480f-96b9-69b4ca20ab0c?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Pure `#ffffff` code pane, ultra-light neutral rails & hairlines | Code, diffs, and red/green status marks stay razor sharp with zero yellow cast. |
| **Adaline** | [View on Mobbin](https://mobbin.com/screens/52ff2184-a039-4ea2-9360-51ffe10fe8f1?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Faint cool-neutral rail + `#ffffff` sheet + quiet tinted code block | Clean, calm AI workbench feel — zero visual fatigue on bright screens. |
| **Grok** | [View on Mobbin](https://mobbin.com/screens/86a66df9-cd32-4aa7-98e7-d80537aa12fd?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Near-white file rail + `#ffffff` Python editor + crisp subtle pill | Effortless hierarchy between file tree and code. |

- **Industry benchmarks:** Vercel Geist (`#FAFAFA`), GitHub Primer (`#F6F8FA`), Stripe (`#F6F9FC`).

---

## Log Entry 14 — Jan 1, 2027 · Visual Polish Pass Across All UI Screens (01–07)

**Goal:** Elevate visual craft across all 7 DiffGate screens (Pure Neutral Zinc + Botanical/Oxblood) using subtle elevation, sharper chrome hierarchy, and calmer rhythm — **zero dashboard KPI cards or charts**.

### Mobbin Screens Inspected (Verified Views)

| App | Surface / Pattern | Mobbin Link | Take (Visual Craft) | Leave |
|---|---|---|---|---|
| **Cursor** | Light Code Review | [View on Mobbin](https://mobbin.com/screens/895fb90e-9390-4c35-a7ab-a6b561e11aa2?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Quiet code card header strip** (`/workspace/server.js` · `Lines 1–14`) inside a `#fafafa` bordered block; clean numbered findings with inline mono code pills instead of heavy boxes. | Chat prompt composer / multi-model tabs |
| **Devin** | Light PR Diff & Diagnosis | [View on Mobbin](https://mobbin.com/screens/943c5aac-94ad-4e06-bbab-70d3a88e3fa1?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Whisper-shadow floating diagnosis card** (`Investigate`) standing out cleanly from the background; diff file header with right-aligned **`+2 -2`** delta counters and generous code line height. | PR reviewers / labels metadata |
| **Braintrust** | Evaluation Inspector | [View on Mobbin](https://mobbin.com/screens/e5a09ab1-2c16-45ec-b85a-d3cf4e011d32?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Tactile segmented control pills**, collapsible `Input` / `Output` inspection sections with quiet syntax highlighting and **focused inline highlight on changed tokens**. | Left product nav / plan usage meter |
| **Tines** | Light Split Workbench | [View on Mobbin](https://mobbin.com/screens/30d76b35-d92e-4eca-a241-561c46891e4a?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Soft rounded panes + whisper shadow**, compact code header (`<> App.tsx ▾` + expand/copy icons), single-line inline execution metadata (`114ms · ✓ Succeeded`). | Timeline bar chart / workflow graph |
| **Adaline** | Prompt & Eval Workbench | [View on Mobbin](https://mobbin.com/screens/e12e8bc8-bdca-45d3-8cc4-06c9c33de376?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Elevated active segmented pill** inside a soft `#f4f4f5` track; quiet inline metadata chips sitting above the prompt surface. | Pass-rate line chart & big `64.00%` KPI header |
| **WRITER** | Agent Deliverables Pane | [View on Mobbin](https://mobbin.com/screens/ffbba5ff-34e6-4ff8-953a-9f4b9f67c9bb?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Clean deliverable / receipt card** (`Files (1)`) with tiny copy/expand icon pair on top right and a soft green `Completed` pill aligned opposite the timestamp. | Dashboard highlights / trial banner |

### 6 Concrete Visual-Polish Upgrades for DiffGate (Paper First)
1. **Subtle pane elevation + crisp hairlines** (Tines / Devin): Add a whisper shadow (`0 1px 2px rgba(24,24,27,0.04)`) on forward `#ffffff` panes so they float gently above the `#f4f4f5` canvas while the `#fafafa` left rail stays flat and recessed.
2. **Code card header bar inside `transform.py`** (Cursor / Tines): Give the code editor block a quiet `#fafafa` header strip (`transform.py` on left, `Python · 24 lines` + copy icon on right) separating the prompt area from executable code.
3. **Tactile segmented tabs** (Adaline / Braintrust): Wrap `Checks (6) | Diff | Receipt` in a soft `#f4f4f5` pill track (`p: 2px`, `r: 8px`) with an elevated `#ffffff` active pill + whisper shadow instead of flat underlined tabs.
4. **Elevated Gemini diagnosis / explanation card** (Devin): Give the `Explain with Gemini` card a crisp hairline + soft shadow (`0 4px 12px rgba(24,24,27,0.06)`) and subtle Botanical left accent bar so AI commentary reads cleanly apart from deterministic rule failures.
5. **Inline execution strip + cleaner diff header** (Tines / Devin): Keep run stats as one quiet monospace strip (`exit 0 · 34 ms · -6 rows` paired with a tiny status pill), and put crisp file path + `+11 -17` counts in the `Diff` header.
6. **Refined RO-Crate deliverable card** (WRITER): Present the downloadable `ro-crate-metadata.json` receipt on Screen `05` as a calm rounded artifact card with top-right `Copy` / `Expand` icons, timestamp, and soft Sage `Verified` pill.

---

## Log Entry 15 — Jan 1, 2027 · Idle Right-Pane Empty State (Screen `01`)

**Problem:** On Screen `01 · Entry & Locked Contract`, the right pane had a large left-aligned hero vertically centered with dead empty space at both top and bottom.

| App | Pattern | Mobbin Link | Takeaway for DiffGate `01` |
|---|---|---|---|
| **Databricks** | SQL Editor Results Empty | [View on Mobbin](https://mobbin.com/screens/4a088ede-35d2-4658-bf1f-eb11ca5fa55b?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Header stays anchored** (`Raw results` tab bar) above a **calm centered icon + 2-line prompt** (`No results available`). |
| **Braintrust** | SQL Sandbox Empty | [View on Mobbin](https://mobbin.com/screens/6409aafb-3070-4b51-b550-19b8ccacf4d7?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Subtle tinted empty well** (`#fafafa` rounded box inside white pane) with one crisp centered line (`Run query to view results`). |
| **Snowflake** | Pipeline Output Empty | [View on Mobbin](https://mobbin.com/screens/03c3e968-0eda-49aa-b2c5-44ccbc35e353?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | **Keeps `Output | DAG` tabs visible** at top above centered monoline icon + short caption (`Run pipeline for results`). |
| **Postman** | Response Pane Empty | [View on Mobbin](https://mobbin.com/screens/9aa92d0c-f15d-42de-ae54-311b3f3665f4?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Anchored `Response` header on top + **quiet centered graphic + 1-line CTA hint** (`Click Send to get a response`). |
| **OpenAI Platform** | Split Detail Empty | [View on Mobbin](https://mobbin.com/screens/2154a273-3987-43c0-8c15-2989d2cb9f39?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Dead-simple centered prompt (`Select an assistant to view details`) — zero dead-feeling numbered essay. |
| **Browserbase** | Playground Preview Empty | [View on Mobbin](https://mobbin.com/screens/724aa67d-0f07-476a-a1cc-e6e46c2b8bc6?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Keeps **bottom `Console` seam** aligned across panes even before execution. |

### Resulting Fix for Screen `01` Right Pane
1. **Anchor a quiet `#fafafa` header strip** (`Verification` + segmented `Checks | Diff | RO-Crate` tabs muted until run) flush with `Datasets` and `transform.py`.
2. **Replace the left-aligned essay** with a **centered icon well (`40×40`) + short title (`Run to verify changes`) + 1-line dynamic description** inside a soft `#fafafa` well.
3. **Keep the bottom footer bar aligned** (`Output stays locked until checks pass or an override is signed.`).

---

## Log Entry 16 — Jan 1, 2027 · Swarm Visual Polish Pass (DS v2.4)

**Goal:** Consolidate verified light-mode Mobbin references across **Left rail**, **`transform.py`**, **`Checks` / Verdict**, **`Diff`**, and **`RO-Crate` / Footer** strictly under DS v2.4 (Pure Neutral Zinc `#f4f4f5`/`#fafafa`/`#ffffff`, Botanical `#234d39`, Oxblood `#8e2420`, `Plus Jakarta Sans` + `IBM Plex Mono`, ≥12px floor, **no dashboards/KPI cards, no thick left-border stripes on cards**).

### Verified Mobbin References (All Visually Inspected by Scouts)

| Surface | App | Mobbin Link | Key Takeaway |
|---|---|---|---|
| **Left rail** | **Klaviyo** | [View on Mobbin](https://mobbin.com/screens/27fcc131-956d-477e-99a8-63a44f08d9d1?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Nested hairline white rule cards (`Publishing rules`) establish parent/child hierarchy purely via borders and spacing — zero thick accent stripes. |
| **Left rail** | **Height** | [View on Mobbin](https://mobbin.com/screens/4c56c92f-4f3f-449e-9b40-e0f5fa46bdca?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Compact white inline dirty-state prompt (`Cancel` + primary `Save`) with crisp keycap hints (`Esc` / `Enter`) instead of a loud full-bleed banner. |
| **Left rail** | **Sana AI** | [View on Mobbin](https://mobbin.com/screens/1aacde4f-eadc-4d2a-9671-62ae6398ed5a?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Ultra-calm `#fafafa` rail separating groups with whitespace; soft `#f4f4f5` borderless tonal inset group directly above a pinned bottom utility footer. |
| **Left rail** | **GitLab** | [View on Mobbin](https://mobbin.com/screens/2989316e-20c3-441b-8a66-efeaf0909ce9?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Quiet neutral rail + joined hairline mono SHA pill (`89499016` \| copy icon) paired with a compact status dot. |
| **`transform.py`** | **Grok** | [View on Mobbin](https://mobbin.com/screens/86a66df9-cd32-4aa7-98e7-d80537aa12fd?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | `#fafafa`/`#f4f4f5` header strip (mono filename left, calm single-row action cluster right) separated by a 1px hairline from a `#ffffff` code canvas; borderless right-aligned gutter and restrained light syntax hues. |
| **`transform.py`** | **Superhuman Docs** | [View on Mobbin](https://mobbin.com/screens/5bec4711-fcbb-49e9-99a8-ddee9a76ae8f?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Lightweight floating/compact icon utilities (`Wrap`, `Copy`, `Find`) keep the editor surface serene; subtle bottom unbuilt-changes strip. |
| **`Diff`** | **Mintlify** | [View on Mobbin](https://mobbin.com/screens/75a194a1-ad5f-44e0-b8eb-6f78bd5598ee?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Very faint full-row tint + stronger inline changed-token highlight pill; slim `⌄ N unmodified lines` collapsed context strip. |
| **`Diff`** | **v0** | [View on Mobbin](https://mobbin.com/screens/fa34ea87-3b4a-4de3-9987-bbfc3e84e470?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Dual line-number gutter (`old`/`new`), wrapped changed lines inside tinted diff rows (no horizontal scroll), compact `↑ ↓` hunk-jump + `Wrap` controls. |
| **`Diff`** | **ChatGPT** | [View on Mobbin](https://mobbin.com/screens/b97bb5e0-a0c2-40dc-807b-7d163a0bde7d?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Rounded 1px-bordered single-file diff card with hairline `Diff` underline and clean view-mode popover (`Unified` / `Full diff`). |
| **`Diff`** | **Neon** | [View on Mobbin](https://mobbin.com/screens/5fb28d4d-e574-43e5-9ea4-79cbee893e0f?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Muted `IBM Plex Mono` `@@ -a,b +c,d @@` hunk markers keeping deltas scannable. |
| **`Checks` / Verdict** | **Vercel** | [View on Mobbin](https://mobbin.com/screens/ff81f1e9-25b1-46f9-8448-31fa40a77e4b?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Pure neutral zinc light UI: thin 1px all-around bordered verdict card (`Build Failed` + 1-line mono summary, zero left stripe) and inline icon+count chips (`✕ 1`, `▲ 1`) instead of KPI cards. |
| **`Checks` / Verdict** | **Railway** | [View on Mobbin](https://mobbin.com/screens/411620e7-9ff6-4062-934b-9d0d31784174?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Full-width subtle red tint on failed step rows (no thick left stripe), right-aligned tabular timing, inline monospace error detail, and compact remediation buttons underneath. |
| **`Checks` / Verdict** | **Mistral AI** | [View on Mobbin](https://mobbin.com/screens/003684d5-a229-4cff-a2a4-25dcbe87ad32?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Hairline-underlined filter tabs with inline counts (`All`, `Fetched`, `Failed`, `Skipped`) for >5 checks. |
| **`RO-Crate` / Footer** | **Exa** | [View on Mobbin](https://mobbin.com/screens/95c9d4c9-4004-4b9a-8c45-896b81b59de6?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Thin `#fafafa` header strip separated by 1px hairline over `#ffffff` JSON body, lowercase format label left, quiet stateful `Copied ✓` feedback right, subtle line-number gutter. |
| **`RO-Crate` / Footer** | **StackAI** | [View on Mobbin](https://mobbin.com/screens/8a375c06-79e0-4ee3-8839-d7720addd284?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Pure white JSON deliverable card with `Formatted | Text` segmented toggle left, Copy icon right, collapsible chevrons, and muted item counts (`{ 20 items`). |

*(Excluded as non-compliant: **Vanta** `media_1.jpg` for KPI dashboard cards; **Stripe** `media_1.jpg` and **Vapi** `bfd65f9b` as dark-mode.)*

### Top 5 Ranked Non-Dashboard Visual-Polish Proposals (DS v2.4)

1. **`Diff` — Two-Tier Botanical/Oxblood Token Highlighting + Dual-Gutter Wrapped Hunks** *(Mintlify, v0, ChatGPT, Neon)*: Replace flat changed-line backgrounds with ultra-light row washes (low-opacity `#234d39` add / `#8e2420` remove) plus stronger inline token highlight pills on the exact changed span. Add a slim unified header (`file` + mono `+a -r` delta, `↑ ↓` hunk jump, `Wrap` toggle), dual line-number gutters with wrapped lines, collapsible `⌄ N unmodified lines` dividers in `#f4f4f5`, and `IBM Plex Mono` `@@ … @@` hunk markers — zero thick left-border stripes.
2. **`Checks` — Hairline-Bordered Verdict Card + Tint-Band Violation Rows** *(Vercel, Railway, Mistral AI)*: Render `Blocked` / `Verified` in a thin 1px all-around Oxblood `#8e2420`/15% or Botanical `#234d39`/15% hairline card on `#ffffff` (status pill + 1-line monospace summary) alongside inline `tabular-nums` count chips (`✕ 2 blocked`, `✓ 5 passed`). Use clean `#ffffff` for passing rows and full-width subtle Oxblood tint (`~4–6%` opacity) for failing rows with inline mono rule/field paths, right-aligned row/line metadata (≥12px), and compact remediation buttons underneath.

---

## Log Entry 17 — Jan 1, 2027 · Final Light-Mode Micro-Polish Pass (Zero New Features)

**Goal:** Check for subtle visual refinements on top of our locked DS v2.4 workbench without adding any features or dashboard elements.

| App | Mobbin Link | Takeaway Applied |
|---|---|---|
| **Browserbase** | [View on Mobbin](https://mobbin.com/screens/118eaf24-c380-4f66-818b-8813c59361f5?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Quiet **`⌘↵` keycap hint** inside the primary `Run` button (`transform.py`). |
| **Mintlify** | [View on Mobbin](https://mobbin.com/screens/75a194a1-ad5f-44e0-b8eb-6f78bd5598ee?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Crisp top/bottom `#e4e4e7` borders + expand chevron on collapsed **`N unmodified rows`** diff hunk separator. |
| **v0** | [View on Mobbin](https://mobbin.com/screens/85059a8f-014c-4ae3-b07f-58c29b3e5b66?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Clean inline diff hunk legibility on light-mode code surfaces. |
| **Devin** | [View on Mobbin](https://mobbin.com/screens/943c5aac-94ad-4e06-bbab-70d3a88e3fa1?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Subtle inline mono pills highlighting code symbols (`Line 6`, `DMS_score_bin`, `taxon`) inside `Explain` findings. |
| **Cursor** | [View on Mobbin](https://mobbin.com/screens/d744068a-1835-4c35-afa2-e560ccbe565d?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Confirmed Pure Neutral Zinc hairline spacing already matches shipped standard. |
| **Vercel** | [View on Mobbin](https://mobbin.com/screens/93c1e7c5-c8ab-4e73-84f2-f8be4cc3da73?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp) | Confirmed dead-center topbar & quiet monochrome code chrome already match shipped standard. |

*Applied in Paper (`02`, `03`, `04`) first, then synced to `web/` (`main @ e9ada1d`).*
3. **`Left rail` — Inset `Protections` Card, Compact Dirty Prompt & Pinned Joined SHA Chip** *(Klaviyo, Height, Sana AI, GitLab)*: Wrap `Protections` in a single hairline-bordered inset card (`#ffffff` inside `#fafafa` rail, or borderless `#f4f4f5` tonal block) with 12px muted sub-details and Botanical `#234d39` strictly on active toggles. Render dirty `Rules changed → Verify` as a compact white hairline card with quiet `Reset` + `Verify` + optional `⌘↵` keycap chip. Pin `Input SHA-256` at the bottom above a 1px `border-t` as a joined hairline mono chip (`hash` \| `Copy` icon).
4. **`transform.py` — Unified `#fafafa` Header Strip + Borderless Gutter** *(Grok, Superhuman Docs)*: Pair a 1px-separated `#fafafa` header strip (`transform.py` in `IBM Plex Mono` left; compact `Wrap` toggle + `Copy` icon right) over a `#ffffff` editor canvas with a borderless muted zinc line-number gutter, ~1.6× line-height at ≥12px, and a restrained light syntax palette (no dark island, no nested borders).
5. **`RO-Crate` / Footer — `ro-crate-metadata.json` Receipt Card + Docked `#fafafa` Action Bar** *(Exa, StackAI)*: Give the receipt card a `#fafafa` 1px-bordered header (`ro-crate-metadata.json`, `Formatted | Raw` toggle, stateful `Copied ✓` feedback), collapsible JSON nodes with muted item counts (`{ 8 keys`), and anchor the sticky bottom action bar on `#fafafa` above a single 1px `#e4e4e7` divider separating the quiet secondary action (`Download JSON`) from the single Botanical `#234d39` (or disabled zinc when Blocked) primary CTA.




