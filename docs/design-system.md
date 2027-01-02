# DiffGate — Design System v2.4 Specification

**Status:** Locked in Paper (`Pa1`) — **update DS alongside every UI change**  

> **Trust & Control Additions (Synced DS v2.4):**
> - **Topbar (Option A1):** Equal `flex: 1` left/right tracks with true dead-center plain text window title (`dataset.csv · sha6 → sha6`), zero breadcrumb chevron, zero pill box.
> - **Official Gemini Mark:** Monochrome filled 4-point SVG path (`web/src/components/GeminiLogo.tsx`, `#234D39` on light / `#FFFFFF` on dark primary) used **exclusively** on LLM actions (`Generate`, `Regenerate`, `Explain`, `Fix traceback`, `Gemini API settings`).
> - **Uniform `60px` Footer Bars (`01`–`06`):** Screen `06` locks all 3 panels to a `60px` bottom footer (`Secondary left, Primary right` with bordered `#FFFFFF` secondary buttons). Left rail `SHA` footer uses a single `36px` joined copy chip (`🔒 SHA  058b2ae47018… | copy`) with `12px` even breathing room.
> - **Control & Provenance Micro-UI:** `↺ Revert patch` button beside `exit 0` restores pre-patch `transform.py`; `View payload sent to Gemini` toggle exposes exact JSON (`schema + diff only · 0 raw rows`); `✦ Explain` sits above the fold beside `Checks | Diff | RO-Crate`; 1-line verdict provenance stamp (`Zero LLM · <sha6> · repaired by <model>`); explicit `gateStatus: BLOCKED` + `decision: force_approved` permanent override copy; quiet `↓ Export gate.json` + `>_ Copy CLI` in `Gate checks` card footer; quiet `?` About popover beside `API key`.
> - **Surface Depth, Polish & Mobile Gate (Final Day 1 Pass):** Two-layer elevation on forward `#ffffff` panes; tactile primary/secondary button depth (`inset` highlight + micro-shadow); recessed `#f4f4f5` segmented tab track; subtle inset well depth on `.editor-shell`, `.diff-card`, and `.crate-card`; `Run ⌘↵` keycap; bordered diff hunk separator with chevron; inline mono code pills in `Explain`; `< 1024px` centered **`08 · Mobile — Desktop Only`** gate; **`design-skill` 19-rule audit (`94/100`, `0` blockers, `0` critical, all 4 warnings fixed)**.
**Last Updated:** January 1, 2027 (Day 1 of 10)  
**Mode:** Light mode — **Pure Neutral (Zinc)** (crisp scientific instrument, non-dashboard)  
**Icons:** **Phosphor Icons** (`@phosphor-icons/react`, `weight="regular"` — `16px` in `md` buttons & dataset rows, `14px` in `sm` buttons, trailing carets & footer meta)

---

## 1. Color Tokens & WCAG 2.2 Verification

### Neutral Surfaces & Inks (Pure Neutral Zinc — Option A)
| Token | Hex | Role | Contrast Notes |
|---|---|---|---|
| `--bg-canvas` | `#f4f4f5` | Outer shell, `10px` pane gutters, footer strip | — |
| `--bg-code` | `#fafafa` | Recessed left rail, code band, secondary hover | — |
| `--bg-sheet` | `#ffffff` | Primary rounded panes, inset cards, active dataset pill | — |
| `--border-hairline` | `#e4e4e7` | Single-axis pane & row hairlines | — |
| `--border-subtle` | `#f4f4f5` | Internal row dividers | — |
| `--border-control` | `#d4d4d8` | Secondary button / input border | — |
| `--ink-primary` | `#18181b` | Headings, active text, deterministic nodes | **17.74:1** on white (**AAA**) |
| `--ink-body` | `#3f3f46` | Prose & reading copy | **10.67:1** on white (**AAA**) |
| `--ink-secondary` | `#52525b` | Labels, inactive items, ghost text | **7.73:1** on white (**AAA**) |
| `--ink-muted` | `#52525b` | Meta, hashes, line numbers, disabled text | **7.03:1** on `#f4f4f5` (**AA+**) |

### Semantic Accents (Warm Archival — Zero Harsh Tailwind Defaults)
| Family | Solid | Hover | Pressed | Soft Tint | Deep Tint | Role |
|---|---|---|---|---|---|---|
| **Botanical** | `#234d39` (**9.43:1 AAA**) | `#1b3d2d` (**11.80:1**) | `#142f22` (**14.16:1**) | `#e4f0e7` (pass `#1d5634`, **7.36:1 AAA**) | `#d2e6d7` | Primary action, Gemini fix/explain, verified pass, focus ring |
| **Oxblood** | `#8e2420` (**8.53:1 AAA**) | `#741c19` (**10.75:1**) | `#5c1513` (**13.15:1**) | `#f8e6e4` (**7.19:1 AAA**) | `#efd1cd` (text `#7c1c18`, **7.21:1 AAA**) | Blocked verdict, removed rows, label flips, signed override |
| **Raw Umber** | `#7f430b` | — | — | `#f7ebd4` (**6.56:1 AA**) | — | Warnings, NaN drift, attention states |

---

## 2. Typography (`IBM Plex Sans` Wordmark + `Plus Jakarta Sans` + `IBM Plex Mono`)

- **Wordmark (`DiffGate`):** `'IBM Plex Sans', 'Plus Jakarta Sans', system-ui, sans-serif` (`600`, `-0.025em`) — direct sibling of `IBM Plex Mono` for quiet scientific brand separation
- **UI / Headings / Reading:** `'Plus Jakarta Sans', system-ui, sans-serif` (Google Fonts)
- **Code / Diffs / IDs / SHA-256 / Metrics:** `'IBM Plex Mono', monospace` with `font-variant-numeric: tabular-nums; font-variant-ligatures: none;`
- **Strict Floor:** Never go below **`12px`**. Every size & line-height is an **even integer**.

| Token | Size / Line-height | Role |
|---|---|---|
| `--text-xs` | `12px / 18px` | Micro meta, SHA-256 hashes, dataset captions, row numbers, status pills, code & diffs (`sm` buttons `12/16`) |
| `--text-sm` | `13px / 18px` | Balanced workbench scale: pane titles, UI controls, sidebar items, contract rules, tabs, checks, prompt & claimed summary |
| `--text-base` | `14px / 20px` | Lead copy & secondary prose |
| `--text-lg` | `16px / 22px` | Brand mark (`DiffGate`), card & dialog titles |
| `--text-xl` | `18px / 24px` | Modal headings & sub-state cards |
| `--text-2xl` | `20px / 26px` | Verdict headlines (`PASS` / `BLOCKED`) |
| `--text-3xl` | `22px / 28px` | Idle hero heading |

---

## 3. Layout, Separation & Even-Number Spacing Grid (`2px` Base)

- **Allowed spacing tokens:** `2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 40` px
- **Pane shell:** 3 soft rounded panes (`border-radius: 10px`), **`10px` gutters**, **uniform `60px` bottom bar (`--pane-footer-h: 60px`)** aligned across left (`Input SHA-256`), center (`Console`), and right (action/status) panes.
- **Left rail separation:**
  - Left pane background recessed to **`#fafafa`** (center & right sit forward at `#ffffff` with whisper shadow `0 1px 2px rgba(24, 24, 27, 0.05), 0 0 0 1px rgba(24, 24, 27, 0.02)`).
  - Active dataset row uses `#ffffff` pill + `1px solid #e4e4e7` border + `16px` Phosphor format icon (`Table` CSV, `Dna` FASTA, `BracketsCurly` JSONL).
  - **`Gate checks`** sits inside an inset **`#ffffff` card** (`1px solid #e4e4e7`, `r: 8px`, `padding: 14px`) with quiet `12px` subtitle **`Post-run · blocks export`** and top-aligned **`Edit` + trailing `CaretDown` (`12px`)**.
  - **`Input SHA-256`** is pinned to the **bottom edge** (`Lock` `14px` + truncated hash + `Copy` `14px`) above a `1px solid #e4e4e7` hairline.
- **Visual polish additions (DS v2.4 — Mobbin Entry 14):**
  - **Code editor card:** `#fafafa` header strip (`border-bottom: 1px solid #e4e4e7`) + framed `#ffffff` code card (`border: 1px solid #e4e4e7`, `r: 8px`, `margin: 12px 16px`).
  - **Tactile segmented tabs:** `Checks | Diff | RO-Crate` inside a `#f4f4f5` pill track (`p: 4px`, `r: 8px`, `gap: 2px`); active tab is elevated `#ffffff` (`r: 6px`, `0 1px 2px rgba(24,24,27,0.06)`, `#18181b` semibold); inactive tabs are transparent `#52525b` medium.
  - **Elevated Gemini explanation card:** `#ffffff` surface, uniform `1px solid #d2e6d7` border, `r: 8px`, `0 4px 12px rgba(24,24,27,0.05)` — **no thick colored `border-left` stripe**.
  - **Execution error traceback card (Screen `06`):** Calm `#fdf7f7` surface, uniform `1px solid #efd1cd` border, `r: 8px`, `0 1px 2px rgba(24,24,27,0.04)` — **no thick colored `border-left` stripe**.
  - **Empty & error states (Screen `07`):** Centered layout with `20px` Phosphor icon inside a `40×40` tinted rounded-square icon well (`#f8e6e4` error / `#e4f0e7` pass / `#f4f4f5` neutral), crisp heading, and centered secondary guidance.
  - **RO-Crate deliverable card (Screen `05`):** Connected `#f4f4f5` header (`ro-crate-metadata.json`, `in:… → out:…`, soft Sage `Verified` pill, Phosphor `Copy` icon, `r: 8px 8px 0 0`) flush above `#fafafa` JSON body (`r: 0 0 8px 8px`, `border-top: none`).
  - **Run & diff metadata:** Single quiet monospace run strip (`exit 0 · 34 ms · output blocked` + `Console`); `Blocked` pill stands alone beside plain `#8e2420` row deltas.
- **Diff lines:** `2px` vertical left accent bar (`#8e2420` for `-`, `#1d5634` for `+`).
- **Controls & cards:** `border-radius: 8px` (`md`), `6px` (`sm`), `4px` (icon badges), `99px` (status pills)

---

## 4. Buttons, Phosphor Icons & Interactive States

**Rule:** *One solid Primary button per pane.* Never place two solid Botanical buttons side by side. Never use murky `opacity` on disabled text — use solid `#52525b` (**7.03:1–7.73:1 AA+/AAA**).

| Variant | Default Icon (`16px` `md`) | Normal | Hover | Pressed | Focus-visible | Disabled | Loading |
|---|---|---|---|---|---|---|---|
| **Primary** | `Wrench` / `DownloadSimple` | `#234d39` / `#ffffff` | `#1b3d2d` | `#142f22` + inset shadow | `2px` `#234d39`, `2px` offset | `#e4e4e7` / `#52525b` (**AAA**) | `#1b3d2d` + spinner |
| **Secondary** | `Key` / `Plus` / trailing `CaretDown` | `#ffffff` + `#d4d4d8` / `#18181b` | `#fafafa` + `#a1a1aa` | `#f4f4f5` + `#71717a` | `2px` `#234d39`, `2px` offset | `#fafafa` / `#52525b` (**AAA**) | `#fafafa` + spinner |
| **Ghost / Text** | `DownloadSimple` | transparent / `#52525b` | `#f4f4f5` / `#18181b` | `#e4e4e7` / `#18181b` | `2px` `#234d39`, `2px` offset | `#52525b` (**AAA**) | — |
| **Destructive** | `ShieldWarning` | `#8e2420` / `#ffffff` | `#741c19` | `#5c1513` + inset shadow | `2px` `#8e2420`, `2px` offset | `#e4e4e7` / `#52525b` | `#741c19` + spinner |
| **Destructive Secondary (`sm`)** | `Warning` (`14px`) | `#ffffff` + `#efd1cd` / `#8e2420` | `#f8e6e4` / `#741c19` | `#efd1cd` / `#5c1513` | `2px` `#8e2420`, `2px` offset | `#fafafa` / `#52525b` | — |
| **Destructive Text** | `Warning` | transparent / `#8e2420` | `#f8e6e4` / `#741c19` | `#efd1cd` / `#5c1513` | `2px` `#8e2420`, `2px` offset | `#52525b` (**AAA**) | — |
| **AI Helper** | `Sparkle` | transparent / `#234d39` | `#e4f0e7` / `#1b3d2d` | `#d2e6d7` / `#142f22` | `2px` `#234d39`, `2px` offset | `#52525b` (**AAA**) | `#e4f0e7` + spinner |

### Sizes (2 Only)
- **`md`:** `36px` height · `8px 16px` padding (ghost `8px 12px`) · `14px / 20px` · `16px` icon · `gap: 8px` · `8px` radius
- **`sm`:** `28px` height · `6px 12px` padding (edit/copy `6px 10px`) · `12px / 16px` · `14px` icon · `gap: 6px` · `6px` radius
- Trailing **`CaretDown` (`14px`)** signals dropdowns (`Demo: Rogue ▾`) or inline drawers (`Edit ▾`).

---

## 5. Custom Brand Marks & Domain Icons (`256×256` Phosphor Duotone Formula)

Pure geometric SVG vector art (**no genAI**), **100% harmonized** with **`@phosphor-icons/react` `weight="duotone"`**:
- **Strict Unified Style:** **`16u` monoline stroke + soft archival tint plane** (zero harsh filled dots/blobs).
- **Canvas:** `viewBox="0 0 256 256"` · **Circle keyline:** `r=96` · **Square keyline:** `x=40, y=40, w=176, h=176, rx=8` · **`32u` safe outer padding**
- **Uniform Stroke Weight:** **STRICTLY `16u`** (`1px` at `16px`, `1.5px` at `24px`, `2px` at `32px`), rounded caps & joins across **every** custom icon, logo mark, and Phosphor duotone icon.
- **Logo Direction Locked — `Molecular Gate` (in Paper `Pa1`, no genAI):**
  - **1A · Linked Hex Gate *(Recommended)*:** Two input hex nodes (`#f8e6e4` Soft Rose & `#f6f2ea` neutral) converging across the gate seam into one verified Botanical hex node (`#e4f0e7` Soft Sage).
  - **1B · Monoline Cluster:** Same sculptural 3-hex silhouette in pure `16u` strokes (`fill="none"`).
  - **1C · Twin Node Seam:** Two offset molecular hexagons resting on opposite sides of a crisp `16u` vertical gate bar.
- **Custom Domain Icons (v3 Duotone, `45°` Octicons & woven-gap craft):**
  - `gate-contract` — Sage duotone `45°` folded verified sheet
  - `claim-mismatch` — Soft Rose lens + broken-gap `≠` slash
  - `rocrate-seal` — Faceted Ochre/Sheet hex-crate (RO-Crate 1.1)
  - `local-sandbox` — Duotone WASM browser window + Sage lock

---

## 6. Motion & Rive Micro-Interactions

Keep everyday UI motion in crisp CSS; reserve **Rive (`@rive-app/react-canvas`)** for signature gate-state storytelling. Always honor `prefers-reduced-motion: reduce` by rendering the static `1A` SVG / Phosphor icon.

### CSS Everyday Transitions & Interaction Polish
- **Duration / Easing:** `100–220ms` · `cubic-bezier(0.2, 0, 0, 1)` (all disabled under `prefers-reduced-motion: reduce`)
- **Shipped motion & interaction polish:**
  - Sliding active indicator pill in `Checks | Diff | RO-Crate` (`180ms` `transform` + `width`)
  - Directional skeleton shimmer sweep (`1.5s` linear gradient) across right pane + full-height left `Gate checks` & `SHA` cold-boot skeletons
  - Inline `Diff` token highlight settle (`420ms`) on `diff-tok-del` / `diff-tok-add`
  - Verdict card & `Gate checks` hit-chip color cross-fade (`200–220ms`)
  - Staggered `check-row` entrance (`30ms` step), `state-icon-well` pop (`180ms`), `payload` drawer reveal (`160ms`), locked-width `Copy → Copied ✓` pop (`140ms`)
  - `6px` translucent slim scrollbars, tactile `:active` press on buttons/tabs/rows, subtle top-to-bottom sheen on primary Botanical buttons (`#285540 → #234D39`), unified `16px` pane padding & `56px` pane headers, polished `Gemini API settings` modal (`Server proxy active` / `0 raw rows sent` strip, `Eye` toggle, docked `60px` footer, `2px` backdrop blur), delta-based center ↔ right pane resizer (`min 460px` each, double-click reset), and working `⌘+Enter` / `Ctrl+Enter` `Run` shortcut

### Rive State-Machine Assets (`web/public/rive/`)
| Asset | Screen(s) | State Machine | Inputs | Motion (`180–400ms`) | Static Fallback |
|---|---|---|---|---|---|
| `gate-logo.riv` | Top bar (all) | `GateLogoSM` | `status`: `idle` \| `running` \| `blocked` \| `pass` | **Running:** input hexes softly pulse. **Blocked:** seam snaps taut (`#8e2420`) with brief lock recoil. **Pass:** nodes merge cleanly into Botanical (`#234d39`) hex. | `1A · Linked Hex Gate` SVG |
| `verdict-seal.riv` | `03`, `04`, `05` | `VerdictSM` | `verdict`: `blocked` \| `pass` | Stroke-draw check on `Verified`; crisp shield-lock settle on `Blocked`. | Phosphor `CheckCircle` / `XCircle` |
| `gemini-bridge.riv` | `02`, `07` | `BridgeSM` | `loading`: `boolean` | Calm pulse traveling across 3 hex nodes while Gemini generates a patch. | CSS subtle progress bar |
| `dropzone-hex.riv` | `07` | `DropSM` | `dragOver`: `boolean` | Input hexes pull gently open inviting dropped CSV / FASTA / JSONL file. | Phosphor `UploadSimple` |

---

## 7. Design System Sheets (DS v2.4)

| DS 01 · Palette & WCAG Audit | DS 02 · Typography & Components |
|:---|:---|
| ![DS 01 · Palette & WCAG Audit](../assets/ds/DS%2001%20%C2%B7%20Palette%20%26%20WCAG%20Audit%402x.jpg) | ![DS 02 · Typography & Components](../assets/ds/DS%2002%20%C2%B7%20Typography%20%26%20Components%402x.jpg) |
| **DS 03 · Buttons, Icons & States** | **DS 04 · Motion & Rive Micro-Interactions** |
| ![DS 03 · Buttons, Icons & States](../assets/ds/DS%2003%20%C2%B7%20Buttons%2C%20Icons%20%26%20States%402x.jpg) | ![DS 04 · Motion & Rive Micro-Interactions](../assets/ds/DS%2004%20%C2%B7%20Motion%20%26%20Rive%20Micro-Interactions%402x.jpg) |
| **DS 05 · Error, Override & API Key** | **DS 06 · Empty, Loading & Error States** |
| ![DS 05 · Error, Override & API Key](../assets/ds/DS%2005%20%C2%B7%20Error%2C%20Override%20%26%20API%20Key%402x.jpg) | ![DS 06 · Empty, Loading & Error States](../assets/ds/DS%2006%20%C2%B7%20Empty%2C%20Loading%20%26%20Error%20States%402x.jpg) |
