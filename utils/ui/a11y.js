import fs from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';

const BASELINE_FILE = path.resolve('data/ui/a11y-baseline.json');

/**
 * Run an axe-core WCAG 2.1 A/AA scan on the current page, attach violations grouped by impact,
 * and fail only on NEW critical violations not listed in data/ui/a11y-baseline.json.
 */
export async function assertPageAccessibility(page, testInfo, pageKey) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const groupedByImpact = {
    critical: [],
    serious: [],
    moderate: [],
    minor: [],
  };

  for (const violation of results.violations) {
    const impact = violation.impact || 'minor';
    const summary = {
      id: violation.id,
      impact,
      description: violation.description,
      nodesCount: violation.nodes.length,
    };
    if (!groupedByImpact[impact]) {
      groupedByImpact[impact] = [];
    }
    groupedByImpact[impact].push(summary);
  }

  await testInfo.attach(`a11y-${pageKey}.json`, {
    body: JSON.stringify(groupedByImpact, null, 2),
    contentType: 'application/json',
  });

  const baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'));

  if (process.env.A11Y_UPDATE_BASELINE === '1') {
    baseline[pageKey] = groupedByImpact.critical.map((item) => item.id);
    fs.writeFileSync(BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`);
    return;
  }

  const allowedIds = new Set(baseline[pageKey] || []);
  const newCritical = groupedByImpact.critical.filter((item) => !allowedIds.has(item.id));

  expect(
    newCritical,
    `New critical accessibility violations on "${pageKey}" (run with A11Y_UPDATE_BASELINE=1 only after logging bugs): ${JSON.stringify(newCritical)}`,
  ).toEqual([]);
}
