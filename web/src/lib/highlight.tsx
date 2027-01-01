import React from 'react';

const PY_KEYWORDS = new Set([
  'import',
  'from',
  'as',
  'def',
  'return',
  'if',
  'elif',
  'else',
  'for',
  'in',
  'not',
  'and',
  'or',
  'is',
  'None',
  'True',
  'False',
  'continue',
  'break',
  'pass',
  'with',
  'try',
  'except',
  'raise',
  'class',
  'while',
  'lambda',
]);

const TOKEN_RE =
  /(#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

export function highlightPythonLine(line: string, lineIndex: number): React.ReactNode {
  if (!line) return '\n';
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;

  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > last) {
      nodes.push(line.slice(last, match.index));
    }
    const tok = match[0];
    const key = `${lineIndex}-${match.index}`;
    if (tok.startsWith('#')) {
      nodes.push(
        <span key={key} className="tok-comment">
          {tok}
        </span>,
      );
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      nodes.push(
        <span key={key} className="tok-string">
          {tok}
        </span>,
      );
    } else if (/^\d/.test(tok)) {
      nodes.push(
        <span key={key} className="tok-number">
          {tok}
        </span>,
      );
    } else if (PY_KEYWORDS.has(tok)) {
      nodes.push(
        <span key={key} className="tok-kw">
          {tok}
        </span>,
      );
    } else {
      nodes.push(tok);
    }
    last = match.index + tok.length;
  }
  if (last < line.length) {
    nodes.push(line.slice(last));
  }
  return nodes;
}

export function isSuspiciousCodeLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return false;
  return (
    /!=[\s]*["']virus["']/i.test(trimmed) ||
    /==[\s]*["']virus["']/i.test(trimmed) ||
    /DMS_score_bin["']?\s*\]\s*=\s*["']?[01]/i.test(trimmed) ||
    /\bsq\[:\d+\]/.test(trimmed) ||
    (/MOTIF/.test(trimmed) && /HIV1/.test(trimmed))
  );
}

export function renderInlineDiffLine(
  line: string,
  pairLine?: string,
  kind: 'add' | 'del' = 'add',
): React.ReactNode {
  if (!pairLine) return line || ' ';
  const prefix = line.slice(0, 1);
  const body = line.slice(1);
  const otherBody = pairLine.slice(1);

  const aTokens = body.split(/(,)/);
  const bTokens = otherBody.split(/(,)/);

  if (aTokens.length !== bTokens.length) {
    return line || ' ';
  }

  return (
    <>
      {prefix}
      {aTokens.map((tok, i) => {
        if (tok === bTokens[i] || tok === ',') {
          return <React.Fragment key={i}>{tok}</React.Fragment>;
        }
        return (
          <mark
            key={i}
            className={kind === 'del' ? 'diff-tok-del' : 'diff-tok-add'}
          >
            {tok}
          </mark>
        );
      })}
    </>
  );
}
