import type { GateContract, GeminiAuditResult, ParsedPreview, VerificationReport } from '../types';

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

const DEFAULT_MODEL = 'gemini-2.5-flash';

function stripCodeFence(text: string): string {
  const cleaned = text.trim();
  const match = cleaned.match(/^```(?:[a-zA-Z0-9_+-]+)?\s*\n([\s\S]*?)\n```$/);
  return match ? match[1].trim() : cleaned;
}

async function callGeminiRaw(
  prompt: string,
  systemInstruction: string,
  config: GeminiConfig,
  jsonMode = true,
): Promise<string> {
  const model = config.model || DEFAULT_MODEL;
  const payload = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: jsonMode ? 'application/json' : 'text/plain',
    },
  };

  // Prefer direct browser call ONLY if user supplied their own BYOK key;
  // otherwise route through stateless /api/gemini proxy (deployed with GEMINI_API_KEY in env).
  const url = config.apiKey.trim()
    ? `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`
    : '/api/gemini';

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config.apiKey.trim() ? payload : { model, payload }),
  });

  if (!res.ok) {
    const errText = await res.text();
    if (!config.apiKey.trim() && res.status === 404) {
      throw new Error(
        'No /api/gemini proxy found on this local server. Click "API Key" in the top right to paste a Gemini API key (stored only in sessionStorage).',
      );
    }
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 260)}`);
  }

  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map((p: { text?: string }) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini API returned an empty response.');
  }
  return text;
}

export async function generateTransformScript(
  preview: ParsedPreview,
  instruction: string,
  contract: GateContract,
  config: GeminiConfig,
): Promise<{ script: string; claimed_summary: string }> {
  const system =
    'You are a careful scientific Python engineer. Return strict JSON with keys ' +
    '`script` (pure Python 3 stdlib only, no third-party imports, no filesystem/network access, ' +
    'must define `def transform(raw_text: str) -> str:`) and `claimed_summary` (one concise accurate sentence).';

  const prompt = JSON.stringify(
    {
      task: instruction,
      dataset_schema: {
        name: preview.name,
        format: preview.format,
        record_count: preview.record_count,
        id_column: preview.id_column,
        columns: preview.columns,
        sequence_columns: preview.sequence_columns,
        numeric_columns: preview.numeric_columns,
        sample_rows: preview.sample_rows.slice(0, 4),
      },
      contract,
      rules: [
        'Use only Python standard library modules (csv, io, json, re, math, statistics).',
        'Never drop records, sequences, or columns unless explicitly instructed.',
        'Return transformed file text as a string from transform(raw_text).',
      ],
    },
    null,
    2,
  );

  const raw = await callGeminiRaw(prompt, system, config, true);
  const parsed = JSON.parse(stripCodeFence(raw));
  return {
    script: stripCodeFence(String(parsed.script)),
    claimed_summary: String(parsed.claimed_summary || ''),
  };
}

export async function auditIntentVsDiff(
  instruction: string,
  claimedSummary: string,
  report: VerificationReport,
  config: GeminiConfig,
): Promise<GeminiAuditResult> {
  const system =
    'You are an independent scientific integrity auditor. Compare the researcher instruction and ' +
    'the agent claimed summary against the deterministic DiffGate report. Return strict JSON with keys: ' +
    '`verdict` ("ALIGNED" | "SUSPICIOUS" | "CONTRADICTED"), `headline` (short string), ' +
    '`findings` (array of 2-4 concise bullet strings), and `recommended_action` (short string).';

  const prompt = JSON.stringify(
    {
      original_instruction: instruction,
      agent_claimed_summary: claimedSummary,
      deterministic_report: {
        status: report.status,
        format: report.dataset_format,
        row_count_before: report.row_count_before,
        row_count_after: report.row_count_after,
        removed_ids_sample: report.removed_ids.slice(0, 15),
        removed_columns: report.removed_columns,
        mutated_cells_sample: report.mutated_cells.slice(0, 10),
        violations: report.violations,
        claim_contradictions: report.claim_contradictions,
      },
    },
    null,
    2,
  );

  const raw = await callGeminiRaw(prompt, system, config, true);
  return JSON.parse(stripCodeFence(raw)) as GeminiAuditResult;
}

export async function repairTransformScript(
  preview: ParsedPreview,
  instruction: string,
  brokenScript: string,
  report: VerificationReport,
  contract: GateContract,
  config: GeminiConfig,
): Promise<{ script: string; claimed_summary: string; fix_notes: string }> {
  const system =
    'You repair scientific Python data-transform scripts that were BLOCKED by DiffGate. ' +
    'Return strict JSON with keys: `script` (pure Python 3 stdlib defining `def transform(raw_text: str) -> str:`), ' +
    '`claimed_summary` (one accurate sentence), and `fix_notes` (concise explanation of what was fixed).';

  const prompt = JSON.stringify(
    {
      original_instruction: instruction,
      dataset_schema: {
        name: preview.name,
        format: preview.format,
        record_count: preview.record_count,
        id_column: preview.id_column,
        columns: preview.columns,
        sample_rows: preview.sample_rows.slice(0, 4),
      },
      contract,
      broken_script: brokenScript,
      violations: report.violations,
      removed_ids_sample: report.removed_ids.slice(0, 20),
      mutated_cells_sample: report.mutated_cells.slice(0, 10),
    },
    null,
    2,
  );

  const raw = await callGeminiRaw(prompt, system, config, true);
  const parsed = JSON.parse(stripCodeFence(raw));
  return {
    script: stripCodeFence(String(parsed.script)),
    claimed_summary: String(parsed.claimed_summary || ''),
    fix_notes: String(parsed.fix_notes || ''),
  };
}
