# DiffGate: Complete UX Flow Map

**Date:** January 1, 2027 (Day 1 of 10)  
**Scope:** Zero-install browser sandbox (Pyodide WASM) mirroring the pure-Python `diffgate` CLI & MCP server. Covers every screen state, decision branch, error path, and RO-Crate 1.1 provenance export.  
**Layout:** Single **3-pane workspace** (no multi-screen wizard). See Paper UX Flow (DS v2.4).

![DiffGate: How DiffGate Works (5-Step UX Flow, DS v2.4)](../assets/ux-flow.jpg)

---

## 1. End-to-End Flow Diagram

```mermaid
flowchart LR
    S1["1. Load dataset<br/>(CSV / FASTA / JSONL · SHA-256)"] --> S2["2. Set protections<br/>(Default rules · optional edit)"]
    S2 --> S3["3. Prepare transform.py<br/>(Demo · Manual · Gemini)"]
    S3 --> S4["4. Run in sandbox<br/>(Pyodide WASM · local tab)"]
    S4 --> S5["5. Verify & diff<br/>(Zero LLM · 7 checks)"]

    S5 -->|"0 violations"| PASS["Verified<br/>(Unlock output + RO-Crate)"]
    S5 -->|"≥ 1 violation"| BLK["Blocked<br/>(Aid: Explain · Fix & re-run · Override… · Export receipt)"]
    S5 -->|"Exit ≠ 0"| ERR["Script Error<br/>(Traceback · input untouched)"]

    BLK -->|"Fix & re-run"| S4
    ERR -->|"Edit / Fix"| S4
```

**Deterministic checks run in Step 5:** `Keep all IDs` · `Protected subsets` · `No duplicate IDs` · `Locked columns` · `Sequence lengths` · `New NaNs & alphabet` · `Stat bounds` · `Positive intent` · `Claim vs. diff`. *(Diff tab supports `Lines | Table` view — `Lines` default, `Table` key-aligned cell diff planned for v2 / Paper concept ready.)*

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
3. **No dead ends on `BLOCKED`:** Every blocked run gives 3 clear exits: **Auto-Fix**, **Signed Human Override**, or **Export Blocked Receipt**.
4. **Contract edits are explicit:** Changing `preserve_id_patterns`, `immutable_columns`, or rule toggles reveals the sticky **`Rules changed → Verify`** bar (or click **Apply & verify** inside the Edit drawer) to re-run deterministic checks against the locked SHA-256 input.
5. **Zero dashboard state:** The user moves *through* a linear proof workflow, not into an overview/analytics home screen.
