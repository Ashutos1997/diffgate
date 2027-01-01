# DiffGate — Complete UX Flow Map

**Date:** January 1, 2027 (Day 1 of 10)  
**Scope:** Browser workbench (Pyodide WASM) — covers every screen state, decision branch, error path, and provenance export.  
**Layout:** Single **3-pane workspace** (no multi-screen wizard) — see [Paper UX Flow (DS v2.4)](https://app.paper.design/file/01MB8D02B73AVKPJ5T6SZN98RR/Pa1).

---

## 1. End-to-End Flow Diagram

```mermaid
flowchart TD
    A["01 · Entry / Landing<br/>(Drop CSV/FASTA/JSONL or pick demo)"] --> B["02 · Lock & Contract<br/>(Parse format · SHA-256 · default gate.json)"]
    B --> C{"How is transform.py created?"}
    C -->|Preset| D1["Run Rogue / Clean Demo"]
    C -->|Manual| D2["Edit transform.py + claim"]
    C -->|Gemini API| D3["Generate w/ Gemini<br/>(uses /api/gemini or BYOK key)"]
    D1 --> E["03 · Sandboxed Execution<br/>(Pyodide WASM · local browser only)"]
    D2 --> E
    D3 --> E
    E --> F{"Execution succeeded?"}
    F -->|Traceback / Error| G["Exec Error State<br/>(Show traceback · input untouched)"]
    G --> D2
    G -->|"Fix error w/ Gemini"| D3
    F -->|exit 0| H["04 · Deterministic Verifier<br/>(Zero LLM · IDs, subsets, labels, seqs, claim)"]
    H --> I{"Gate Verdict"}
    I -->|0 blocking| J["05a · PASS Proof Sheet<br/>(Verified diff · green seal)"]
    I -->|>=1 blocking| K["05b · BLOCKED Proof Sheet<br/>(Claim struck through · redline diff)"]
    K -->|"Optional"| L["Explain w/ Gemini<br/>(Read-only diagnosis · verdict unchanged)"]
    L --> K
    K -->|"Path A: Repair"| M["Reject & Auto-Fix (Gemini)<br/>(Writes patch + updated claim)"]
    M --> E
    K -->|"Path B: Override"| N["Human Override Form<br/>(Approver + mandatory reason)"]
    N --> O["Signed Override Recorded<br/>(Logged into RO-Crate)"]
    K -->|"Path C: Audit Only"| P["Export Blocked Receipt<br/>(No output file written)"]
    J --> Q["Commit & Download Output<br/>+ Export RO-Crate Receipt (.json)"]
    O --> Q
```

---

## 2. Screen / State Inventory

| # | State | User Goal | Primary Action | Key Output / Trust Signal |
|---|---|---|---|---|
| **01** | **Entry / Landing** | Bring a dataset or try a real failure mode | Drop local file or pick 1 of 3 demos | "Stays in browser · SHA-256 on load" |
| **02** | **Dataset Locked** | Confirm what's protected before running | Review/edit rules or run script | `format`, `record_count`, `sha256`, active subsets & locked columns |
| **03** | **Running** | Know code runs safely in browser | *(Wait ~10–40ms)* | Sandbox status chip + live console |
| **04** | **Exec Error** | Understand broken Python script | Edit script or ask Gemini to fix | Exact Python traceback; locked input untouched |
| **05a** | **PASS Proof Sheet** | Confirm transform is clean & export | `Download output` | Verified diff + `Export RO-Crate` |
| **05b** | **BLOCKED Proof Sheet** | See *what changed* vs. *what was claimed* | `Fix & re-run` | Struck-through claim, exact removed IDs, `0 → 1` mutation, `Export receipt` |
| **06** | **Human Override** | Intentionally accept a blocked change | `Override…` → `Sign & unlock` | Override (`approver` + `reason`) permanently embedded in RO-Crate receipt |
| **07** | **API Key Modal (BYOK)** | Supply own Gemini key for local/unlimited runs | `API key` → `Save` / `Clear key` | Stored in `sessionStorage` only; never committed or sent to DiffGate server |

---

## 3. Core UX Principles Encoded in This Flow
1. **Deterministic gate always runs last:** Even after **Gemini Generate** or **Gemini Auto-Fix**, the output *always* re-enters step **04 (Deterministic Verifier)** before it can pass.
2. **Gemini explains; Python decides:** `Explain w/ Gemini` is strictly read-only and can never flip `BLOCKED` to `PASS`.
3. **No dead ends on `BLOCKED`:** Every blocked run gives 3 clear exits — **Auto-Fix**, **Signed Human Override**, or **Export Blocked Receipt**.
4. **Contract edits are explicit:** Changing `preserve_id_patterns`, `immutable_columns`, or rule toggles reveals the sticky **`Rules changed → Verify`** bar (or click **Apply & verify** inside the Edit drawer) to re-run deterministic checks against the locked SHA-256 input.
5. **Zero dashboard state:** The user moves *through* a linear proof workflow, not into an overview/analytics home screen.
