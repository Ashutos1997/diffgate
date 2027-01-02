# DiffGate — UX Writing & Microcopy Guide

**Audience:** Computational biologists, ML/protein engineers, and technical hackathon judges scanning under time pressure.  
**Voice:** Objective, deterministic, calm, domain-accurate — like a lab instrument or `git diff`, never a chatbot or SaaS marketer.

---

## 1. What Builds (and Breaks) Trust With Our Audience

| Builds Trust | Breaks Trust |
|---|---|
| Exact record counts, IDs, columns, and hashes (`6 viral rows removed`, `058b2a → 5beff8`) | Vague summaries (`Something went wrong`, `Invalid input`, `Processing…`) |
| Clear separation of **who did what** (`Deterministic check` vs. `Gemini suggestion · read-only` vs. `Signed by ashutos@lab.edu`) | Blending AI commentary with rule verdicts (`AI verified your data`) |
| Keeping scientific jargon intact (`DMS_score_bin`, `FASTA`, `SHA-256`, `RO-Crate 1.1`) | Over-simplifying terms into consumer fluff (`gene file`, `safety seal`) |
| Stating what stayed **safe/untouched** on errors (`Input untouched · Script preserved`) | Silent side effects or ambiguous button labels (`Submit`, `Proceed`, `OK`) |
| Plain, literal verbs (`Fix & re-run`, `Sign & unlock`, `Export RO-Crate`) | Hype words (`Magic fix`, `AI-powered`, `Supercharge`, `Oops!`) |

---

## 2. Five Core Writing Rules

1. **State → Evidence → Next Action** (for every error, block, and warning):
   - *State:* `Six viral assays disappeared, and one protected label changed.`
   - *Evidence:* `SARS2_RBD::N501Y, E484K · TP53_HUMAN_2018 0 → 1`
   - *Next action:* `Fix & re-run` / `Override…`
2. **Preserve State Explicitly:** Whenever execution, parsing, or an API call fails, say what did *not* change:
   - `Input file untouched.` / `Your script was preserved.`
3. **Never Blame the User:** Describe the mismatch neutrally instead of calling input "bad" or "illegal":
   - *Avoid:* `Invalid file type` / `You must enter a reason`
   - *Use:* `Could not read report.pdf. Supported: CSV, TSV, FASTA, JSONL.` / `Add a short justification to record in the RO-Crate receipt.`
4. **Calibrate AI Provenance:** Never let Gemini sound like the gatekeeper:
   - Deterministic verifier **decides** (`Blocked` / `Verified`).
   - Gemini **proposes or explains** (`Explain with Gemini (read-only)` · `verdict unchanged` · `AI-suggested patch — re-run checks`).
5. **Quantify Latency & Scope:** Prefer concrete numbers over vague spinners:
   - *Avoid:* `Loading…`
   - *Use:* `Loading Pyodide sandbox (~2–4s)…` / `Executed in 34ms · exit 0`

---

## 3. Canonical Terminology (Use One Word Everywhere)

| Concept | Use | Avoid Mixing With |
|---|---|---|
| Dataset rules | **Gate checks** *(UI, w/ `Post-run · blocks export`)* / **contract** *(technical meta only)* | "Protections", "Guardrails", "Policies", "Settings" |
| Verifier outcome: fail | **Blocked** | "Failed", "Rejected", "Invalid" |
| Verifier outcome: pass | **Verified** *(badge)* / **0 violations** *(empty state)* | "All good!", "Approved!", "Success!" |
| Human bypass | **Override…** *(trigger)* → **Sign & unlock** *(confirm)* | "Force Approve", "Skip checks", "Ignore" |
| AI explanation | **Explain with Gemini (read-only)** | "Ask AI", "Chat", "AI Diagnosis" |
| AI code repair | **Fix & re-run** | "Auto-fix", "Magic repair", "Polish" |
| Export artifact | **RO-Crate receipt** (`ro-crate-metadata.json`) | "Audit PDF", "Certificate", "Log file" |
| Data privacy note | **Local sandbox · raw bytes stay in browser** | "100% secure & private!" |

---

## 4. Screen-by-Screen Copy Audit (`01`–`07`)

| Screen | Current Copy | Recommended Polish | Why It Works Better |
|---|---|---|---|
| **01 · Idle** | `Run` / `Demo: Rogue` | Keep `Run` + `Demo: Rogue` *(clear & literal)* | Fast for judges; zero fluff. |
| **02 · Loading** | `Generating a contract-compliant patch...` | `Drafting patch with Gemini…` + subtext `DiffGate will re-run all checks automatically before unlocking export.` | Shorter, owns the AI role accurately, avoids promising compliance *before* checks run! |
| **03 · BLOCKED** | `Six viral assays disappeared, and one protected label changed.` | Keep — strong lead! Footer button: `Export receipt` (secondary button, tooltip: *"Download blocked RO-Crate receipt JSON-LD"*) | Fits cleanly beside `Override…` and `Fix & re-run` with zero truncation. |
| **04 · Diff** | `Wrap: On` / `2 flagged lines` | Keep — crisp developer phrasing | Instant scan. |
| **05 · PASS** | `All checks passed. Ready to export.` | `0 violations. All 16 records verified.` | Quantifies *what* passed instead of generic "All checks". |
| **06 · Traceback** | `transform.py stopped before writing output.` | Keep — great! Add tiny line reference `KeyError on line 8` above traceback | Lets engineers spot the fault in <1s. |
| **06 · Override** | `Sign & unlock output` | Keep! Change button in `07` empty validation to disabled `Sign & unlock` + helper `Required: written justification for RO-Crate receipt.` | Neutral, explains *why* it's required. |
| **07 · Error 429** | `Rate limit reached` | Keep! Subtext: `Script preserved. Retry in a moment or add a Gemini API key.` | Tight, scannable, reassures state safety. |
| **07 · Cold Boot** | `Loading sandbox... (~2–4s)` | `Loading Pyodide sandbox (~2–4s)` | Names the runtime transparently. |

---

## 5. Pre-Ship Microcopy Check
Before changing any label in Paper or `web/`:
1. Can a researcher tell **what changed**, **who caused it** (script vs. Gemini vs. deterministic check), and **what happens next** in under 2 seconds?
2. Did we avoid exclamation marks, emojis, `"Oops"`, and marketing adjectives?
3. Are counts, line numbers, file names, and hashes concrete?
