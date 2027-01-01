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

## 2. `examples/proteingym_dms_sample.csv` — Real ProteinGym DMS Assay Scores

- **Source:** [`OATML-Markslab/ProteinGym`](https://huggingface.co/datasets/OATML-Markslab/ProteinGym) (Notin et al., NeurIPS 2023)
- **License:** Open benchmark release (MIT / dataset-specific original study licenses)
- **Retrieved:** January 1, 2027 — exact published `DMS_score` (rounded to 4 decimals) & `DMS_score_bin`:

| `DMS_id` | ProteinGym Assay File | Mutants (`DMS_score`, `bin`) |
|---|---|---|
| `TP53_HUMAN_2018` | `P53_HUMAN_Giacomelli_WT_Nutlin_2018.csv` | `R175H` (`-1.7914`, `0`), `G245S` (`-1.1464`, `0`), `T125M` (`-0.5168`, `1`), `V157F` (`-0.6763`, `1`) |
| `BRCA1_HUMAN_2018` | `BRCA1_HUMAN_Findlay_2018.csv` | `C61G` (`-1.7383`, `0`), `M18T` (`-1.8874`, `0`) |
| `GFP_AEQVI_2016` | `GFP_AEQVI_Sarkisyan_2016.csv` | `S65T` (`3.5504`, `1`), `Y66C` (`1.3010`, `0`) |
| `BLAT_ECOLX_2015` | `BLAT_ECOLX_Stiffler_2015.csv` | `E102K` (`-0.0629`, `1`), `G236S` (`-1.4671`, `0`) |
| `SARS2_RBD_2020` | `SPIKE_SARS2_Starr_bind_2020.csv` | `N501Y` (`0.2400`, `1`), `E484K` (`0.0600`, `1`) |
| `IAV_HA_2016` | `A0A2Z5U3Z0_9INFA_Doud_2016.csv` | `Y10F` (`0.4416`, `1`), `E203D` (`-2.6587`, `0`) |
| `HIV1_ENV_2018` | `A0A192B1T2_9HIV1_Haddox_2018.csv` | `D361R` (`-3.9521`, `0`), `N151K` (`-2.9008`, `0`) |

- **Sequences:** Reviewed **UniProtKB / Swiss-Prot** 60-aa fragments (`P04637`, `P38398`, `P42212`, `P62593`, `P0DTC2`, `P03452`, `P04578`).
- **RO-Crate provenance:** Exported `ro-crate-metadata.json` receipts automatically attach `sourceDataset`, `uniprotAccessions`, and `sourceUrl` on `#input-<hash>` for all 3 bundled examples.

## 3. `examples/mutation_sft_sample.jsonl`

- **Sequences:** Reviewed **UniProtKB / Swiss-Prot** entries (`P04637`, `P38398`, `P42212`, `P62593`, `P0CG47`, `P0DTC2`, `P03452`, `P04578`) paired with concise mutation-effect benchmark prompts.
- **No medical advice or patient data:** Strictly public protein/benchmark metadata for data-integrity verification.

## 4. `examples/messy_upload_sample.tsv`

- Tiny tab-delimited (`\t`), CRLF (`\r\n`) fixture for testing drag-and-drop custom uploads via **`+ Add`** in the web workbench or local CLI.
