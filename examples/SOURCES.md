# Example Dataset Sources & Licenses

All real biological sequences in `examples/protein_panel.fasta` were fetched directly from the official **UniProtKB / Swiss-Prot REST API** (`https://rest.uniprot.org/uniprotkb/{ACC}.fasta`).

## 1. `examples/protein_panel.fasta` — Real UniProtKB / Swiss-Prot Sequences

- **Source:** [UniProt Consortium](https://www.uniprot.org/) (reviewed Swiss-Prot entries)
- **License:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
- **Retrieved:** January 1, 2027

| Record ID | UniProt Accession | Organism | Coordinates | Length | Protein |
|---|---|---|---|---|---|
| `TP53_HUMAN_DBD` | [`P04637`](https://www.uniprot.org/uniprotkb/P04637) | *Homo sapiens* | `1–60` | 60 aa | Cellular tumor antigen p53 (N-terminal fragment) |
| `GFP_AEQVI_CORE` | [`P42212`](https://www.uniprot.org/uniprotkb/P42212) | *Aequorea victoria* | `1–60` | 60 aa | Green fluorescent protein |
| `BLAT_ECOLX_RTEM` | [`P62593`](https://www.uniprot.org/uniprotkb/P62593) | *Escherichia coli* | `1–60` | 60 aa | Beta-lactamase TEM |
| `LYSC_CHICK_CAT` | [`P00698`](https://www.uniprot.org/uniprotkb/P00698) | *Gallus gallus* | `19–88` | 70 aa | Lysozyme C (mature chain fragment) |
| `UBIQ_HUMAN_FULL` | [`P0CG47`](https://www.uniprot.org/uniprotkb/P0CG47) | *Homo sapiens* | `1–76` | 76 aa | Ubiquitin monomer |
| `SARS2_RBD_MOTIF` | [`P0DTC2`](https://www.uniprot.org/uniprotkb/P0DTC2) | *SARS-CoV-2* | `331–390` | 60 aa | Spike glycoprotein RBD fragment |
| `IAV_HA_MOTIF` | [`P03452`](https://www.uniprot.org/uniprotkb/P03452) | *Influenza A virus (H1N1 PR8)* | `1–60` | 60 aa | Hemagglutinin |
| `HIV1_ENV_MOTIF` | [`P04578`](https://www.uniprot.org/uniprotkb/P04578) | *HIV-1 (HXB2)* | `1–60` | 60 aa | Envelope glycoprotein gp160 |

## 2. `examples/proteingym_dms_sample.csv` & `examples/mutation_sft_sample.jsonl`

- **Sequences:** All sequence strings match reviewed **UniProtKB / Swiss-Prot** entries (`P04637`, `P38398` BRCA1, `P42212`, `P62593`, `P0CG47`, `P0DTC2`, `P03452`, `P04578`).
- **Benchmark schema:** Aligned to [ProteinGym DMS](https://proteingym.org/) (`OATML-Markslab/ProteinGym`, Notin et al., NeurIPS 2023; `217` official substitution assays in `reference_files/DMS_substitutions.csv`). Compact 16-row / 8-row fixtures keep browser Pyodide execution instant.
- **RO-Crate provenance:** Exported `ro-crate-metadata.json` receipts automatically attach `sourceDataset`, `uniprotAccessions`, and `sourceUrl` on `#input-<hash>` for all 3 bundled examples.
- **No medical advice or patient data:** Strictly public protein/benchmark metadata for data-integrity verification.

## 3. `examples/messy_upload_sample.tsv`

- Tiny tab-delimited (`\t`), CRLF (`\r\n`) fixture for testing drag-and-drop custom uploads via **`+ Add`** in the web workbench or local CLI.
