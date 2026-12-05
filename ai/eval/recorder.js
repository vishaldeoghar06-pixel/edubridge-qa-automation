import fs from 'node:fs';
import path from 'node:path';

export const EVAL_DIR = path.resolve('reports/ai-eval');
export const EVAL_LOG_FILE = path.join(EVAL_DIR, 'results.jsonl');

/** Record one AI evaluation check so teardown can build the category summary report. */
export function recordEvalResult(category, id, passed, details = '') {
  fs.mkdirSync(EVAL_DIR, { recursive: true });
  const entry = { category, id, passed: Boolean(passed), details };
  fs.appendFileSync(EVAL_LOG_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
}
