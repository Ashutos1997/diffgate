export type DatasetFormat = 'proteingym_csv' | 'fasta' | 'sft_jsonl' | 'csv';

export interface GateContract {
  name: string;
  preserve_all_ids: boolean;
  max_row_drop_pct: number;
  no_duplicate_ids: boolean;
  preserve_id_patterns: string[];
  preserve_columns: string[];
  immutable_columns: string[];
  sequence_columns: string[];
  allowed_alphabet: string;
  preserve_sequence_lengths: boolean;
  min_seq_length: number | null;
  max_new_nans: number;
  max_mean_shift_std: number | null;
  block_on_claim_mismatch: boolean;
  notes: string;
}

export interface Violation {
  rule: string;
  severity: 'block' | 'warn';
  message: string;
  affected_ids: string[];
  details?: Record<string, unknown>;
}

export interface MutatedCell {
  id: string;
  column: string;
  before: string;
  after: string;
}

export interface VerificationReport {
  status: 'PASS' | 'BLOCKED';
  passed: boolean;
  dataset_name: string;
  dataset_format: DatasetFormat;
  id_column: string;
  input_sha256: string;
  output_sha256: string;
  bytes_unchanged: boolean;
  row_count_before: number;
  row_count_after: number;
  row_delta: number;
  row_drop_pct: number;
  removed_ids: string[];
  added_ids: string[];
  duplicate_ids_after: string[];
  removed_columns: string[];
  added_columns: string[];
  mutated_cells: MutatedCell[];
  mutated_cell_count: number;
  numeric_stats: Record<string, Record<string, number | null>>;
  violations: Violation[];
  claim_contradictions: string[];
  unified_diff: string;
  contract_name: string;
  blocking_count: number;
  warning_count: number;
}

export interface ParsedPreview {
  name: string;
  format: DatasetFormat;
  record_count: number;
  id_column: string;
  columns: string[];
  sequence_columns: string[];
  numeric_columns: string[];
  sha256: string;
  default_contract: GateContract;
  sample_rows: Record<string, string>[];
}

export interface GeminiAuditResult {
  verdict: 'ALIGNED' | 'SUSPICIOUS' | 'CONTRADICTED';
  headline: string;
  findings: string[];
  recommended_action: string;
}

export interface DemoScenario {
  id: string;
  label: string;
  badge: string;
  fileName: string;
  samplePath: string;
  instruction: string;
  rogueClaim: string;
  rogueScript: string;
  cleanClaim: string;
  cleanScript: string;
  contextNote: string;
}
