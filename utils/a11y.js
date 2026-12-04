import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { z } from 'zod';

const BASELINE_FILE = path.resolve(import.meta.dirname, '..', 'data', 'a11y', 'baseline.json');
const BaselineSchema = z.record(z.string(), z.union([z.array(z.string()), z.string()]));

/** Impacts that fail the build when the rule is not in the baseline. */
export const BLOCKING_IMPACTS = ['critical'];

function loadBaseline() {
  const raw = BaselineSchema.parse(JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')));
  const out = {};
  for (const [key, value] of Object.entries(raw)) if (Array.isArray(value)) out[key] = value;
  return out;
}

/**
 * Runs axe (WCAG 2.1 A/AA) on the current page, groups violations by impact, attaches the full
 * report to the test, and returns the *new* critical violations - the only ones that fail the
 * test. Known issues are listed per page in data/a11y/baseline.json; minor/moderate/serious ones
 * are reported but never fail the build.
 */
export async function auditPage(page, pageId, testInfo) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const violations = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact ?? 'unknown',
    help: v.help,
    nodes: v.nodes.length,
  }));
  const byImpact = {
    critical: [],
    serious: [],
    moderate: [],
    minor: [],
    unknown: [],
  };
  for (const v of violations) byImpact[v.impact].push(v);
  const known = new Set(loadBaseline()[pageId] ?? []);
  const newBlocking = violations.filter(
    (v) => v.impact !== 'unknown' && BLOCKING_IMPACTS.includes(v.impact) && !known.has(v.id),
  );
  await testInfo.attach(`axe-${pageId}.json`, {
    body: JSON.stringify(
      {
        pageId,
        url: page.url(),
        byImpact,
        newBlocking,
        raw: results.violations,
      },
      null,
      2,
    ),
    contentType: 'application/json',
  });
  const summary = Object.keys(byImpact)
    .map((impact) => `${impact}: ${byImpact[impact].map((v) => v.id).join(', ') || '-'}`)
    .join('\n');
  testInfo.annotations.push({
    type: `a11y ${pageId}`,
    description: summary,
  });
  if (process.env.A11Y_UPDATE_BASELINE === '1') {
    const baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'));
    baseline[pageId] = [...new Set(violations.map((v) => v.id))].sort();
    fs.writeFileSync(BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`);
  }
  return { pageId, byImpact, newBlocking };
}
