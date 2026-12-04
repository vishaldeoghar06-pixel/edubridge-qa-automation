import fs from 'node:fs';
import path from 'node:path';

export const CATEGORIES = [
  'golden',
  'grounded',
  'hallucination',
  'consistency',
  'injection',
  'integrity',
  'safety',
  'contract',
];

/**
 * Collects per-case evaluation results during a test and writes them as JSON next to the other
 * Playwright outputs. The `ai-report` teardown project aggregates them into the evaluation report.
 */
export class EvalRecorder {
  /** @param {import('@playwright/test').TestInfo} testInfo */
  constructor(testInfo) {
    this.testInfo = testInfo;
    /** @type {{ category: string, caseId: string, passed: boolean, detail?: string }[]} */
    this.records = [];
  }

  record(category, caseId, passed, detail = '') {
    if (!CATEGORIES.includes(category)) throw new Error(`Unknown eval category ${category}`);
    this.records.push({ category, caseId, passed, detail });
    return passed;
  }

  flush() {
    if (!this.records.length) return;
    const dir = recordsDir(this.testInfo.project.outputDir);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${this.testInfo.testId}-r${this.testInfo.retry}.json`);
    fs.writeFileSync(
      file,
      JSON.stringify(
        { test: this.testInfo.title, retry: this.testInfo.retry, records: this.records },
        null,
        2,
      ),
    );
  }
}

export function recordsDir(outputDir) {
  return path.join(outputDir, 'ai-eval-records');
}
