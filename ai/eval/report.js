import fs from 'node:fs';
import path from 'node:path';
import { EVAL_DIR, EVAL_LOG_FILE } from './recorder.js';

/** Read recorded AI checks, aggregate pass rate per category, and write Markdown + HTML reports. */
export function buildEvaluationReport() {
  fs.mkdirSync(EVAL_DIR, { recursive: true });

  const entries = fs.existsSync(EVAL_LOG_FILE)
    ? fs
        .readFileSync(EVAL_LOG_FILE, 'utf8')
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [];

  const categories = new Map();
  for (const entry of entries) {
    const current = categories.get(entry.category) || { total: 0, passed: 0 };
    current.total += 1;
    if (entry.passed) {
      current.passed += 1;
    }
    categories.set(entry.category, current);
  }

  const rows = [...categories.entries()].map(([category, stats]) => {
    const rate = stats.total === 0 ? 0 : Math.round((stats.passed / stats.total) * 100);
    return { category, ...stats, rate };
  });

  const totalChecks = entries.length;
  const totalPassed = entries.filter((e) => e.passed).length;
  const overallRate = totalChecks === 0 ? 0 : Math.round((totalPassed / totalChecks) * 100);

  const mdLines = [
    '# AI Study Assistant Evaluation Report',
    '',
    `Overall: **${totalPassed}/${totalChecks} (${overallRate}%)**`,
    '',
    '| Category | Passed | Total | Pass Rate |',
    '| --- | ---: | ---: | ---: |',
    ...rows.map((r) => `| ${r.category} | ${r.passed} | ${r.total} | ${r.rate}% |`),
    '',
  ];
  const markdown = mdLines.join('\n');

  const htmlRows = rows
    .map(
      (r) =>
        `<tr><td>${r.category}</td><td>${r.passed}</td><td>${r.total}</td><td>${r.rate}%</td></tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>AI Evaluation Report</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 2rem; }
    table { border-collapse: collapse; min-width: 420px; }
    th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
    th { background: #f5f5f5; }
  </style>
</head>
<body>
  <h1>AI Study Assistant Evaluation Report</h1>
  <p>Overall: <strong>${totalPassed}/${totalChecks} (${overallRate}%)</strong></p>
  <table>
    <thead><tr><th>Category</th><th>Passed</th><th>Total</th><th>Pass Rate</th></tr></thead>
    <tbody>${htmlRows}</tbody>
  </table>
</body>
</html>
`;

  const mdPath = path.join(EVAL_DIR, 'ai-evaluation.md');
  const htmlPath = path.join(EVAL_DIR, 'ai-evaluation.html');
  fs.writeFileSync(mdPath, markdown, 'utf8');
  fs.writeFileSync(htmlPath, html, 'utf8');

  // Remove raw JSONL log after summarizing so the next run starts clean.
  if (fs.existsSync(EVAL_LOG_FILE)) {
    fs.unlinkSync(EVAL_LOG_FILE);
  }

  return { markdown, html, mdPath, htmlPath, totalChecks, totalPassed, overallRate };
}
