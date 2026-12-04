import fs from 'node:fs';
import path from 'node:path';
import { CATEGORIES, recordsDir } from './recorder.js';

/**
 * Aggregates the per-test records into pass rates per category. When a test was retried only
 * its last attempt counts, so the report matches what the Playwright report says.
 */
export function buildEvaluation(outputDir) {
  const dir = recordsDir(outputDir);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
  const latest = new Map();
  for (const file of files) {
    const [testId, retry] = file.replace('.json', '').split('-r');
    const current = latest.get(testId);
    if (!current || Number(retry) > current.retry)
      latest.set(testId, { retry: Number(retry), file });
  }
  const records = [...latest.values()].flatMap(
    ({ file }) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')).records,
  );
  const categories = CATEGORIES.map((category) => {
    const rows = records.filter((r) => r.category === category);
    const passed = rows.filter((r) => r.passed).length;
    return {
      category,
      total: rows.length,
      passed,
      rate: rows.length ? passed / rows.length : null,
    };
  });
  const failures = records.filter((r) => !r.passed);
  return { categories, failures, total: records.length, passed: records.length - failures.length };
}

const pct = (rate) => (rate === null ? 'n/a' : `${(rate * 100).toFixed(1)}%`);

export function toMarkdown(evaluation, meta) {
  const lines = [
    '# AI Study Assistant - evaluation report',
    '',
    `- Mode: **${meta.mode}**  |  Generated: ${meta.generatedAt}  |  Golden dataset v${meta.datasetVersion}`,
    `- Overall: **${evaluation.passed}/${evaluation.total}** checks passed`,
    '',
    '| Category | Passed | Total | Pass rate |',
    '|---|---:|---:|---:|',
    ...evaluation.categories.map(
      (c) => `| ${c.category} | ${c.passed} | ${c.total} | ${pct(c.rate)} |`,
    ),
    '',
    '## Failed checks',
    '',
    ...(evaluation.failures.length
      ? evaluation.failures.map((f) => `- **${f.category} / ${f.caseId}**: ${f.detail}`)
      : ['None.']),
    '',
  ];
  return lines.join('\n');
}

export function toHtml(evaluation, meta) {
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch],
    );
  const rows = evaluation.categories
    .map(
      (c) =>
        `<tr><td>${esc(c.category)}</td><td>${c.passed}</td><td>${c.total}</td><td class="${c.rate === 1 ? 'ok' : c.rate === null ? '' : 'bad'}">${pct(c.rate)}</td></tr>`,
    )
    .join('');
  const failures = evaluation.failures.length
    ? `<ul>${evaluation.failures.map((f) => `<li><b>${esc(f.category)} / ${esc(f.caseId)}</b>: ${esc(f.detail)}</li>`).join('')}</ul>`
    : '<p>None.</p>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>AI evaluation</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:2rem;max-width:56rem}table{border-collapse:collapse}
td,th{border:1px solid #ccc;padding:.35rem .75rem;text-align:left}.ok{color:#11734b}.bad{color:#b3261e;font-weight:600}</style>
</head><body><h1>AI Study Assistant - evaluation report</h1>
<p>Mode <b>${esc(meta.mode)}</b> · generated ${esc(meta.generatedAt)} · golden dataset v${esc(meta.datasetVersion)} ·
<b>${evaluation.passed}/${evaluation.total}</b> checks passed</p>
<table><tr><th>Category</th><th>Passed</th><th>Total</th><th>Pass rate</th></tr>${rows}</table>
<h2>Failed checks</h2>${failures}</body></html>`;
}
