import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

const copies = [
  ['diffgate/__init__.py', 'public/py/diffgate/__init__.py'],
  ['diffgate/core/__init__.py', 'public/py/diffgate/core/__init__.py'],
  ['diffgate/core/hashlock.py', 'public/py/diffgate/core/hashlock.py'],
  ['diffgate/core/parsers.py', 'public/py/diffgate/core/parsers.py'],
  ['diffgate/core/invariants.py', 'public/py/diffgate/core/invariants.py'],
  ['diffgate/core/verifier.py', 'public/py/diffgate/core/verifier.py'],
  ['diffgate/core/rocrate.py', 'public/py/diffgate/core/rocrate.py'],
  ['diffgate/core/gemini.py', 'public/py/diffgate/core/gemini.py'],
  ['examples/proteingym_dms_sample.csv', 'public/samples/proteingym_dms_sample.csv'],
  ['examples/protein_panel.fasta', 'public/samples/protein_panel.fasta'],
  ['examples/mutation_sft_sample.jsonl', 'public/samples/mutation_sft_sample.jsonl'],
];

for (const [srcRel, dstRel] of copies) {
  const src = path.join(repoRoot, srcRel);
  const dst = path.join(repoRoot, 'web', dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

console.log(`Synced ${copies.length} files from core/ and examples/ into web/public/.`);
