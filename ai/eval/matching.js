/** Normalize text for fact comparison (lowercase, remove punctuation, collapse spaces). */
export function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fact-based matching strategy for non-deterministic LLM outputs.
 * Each expected fact is a list of acceptable phrasings (synonyms);
 * a fact passes if at least one phrasing appears in the normalized answer.
 */
export function evaluateFacts(answer, expectedFacts) {
  const normalizedAnswer = normalizeText(answer);
  const missingFacts = [];

  for (const synonyms of expectedFacts) {
    const matched = synonyms.some((phrase) => normalizedAnswer.includes(normalizeText(phrase)));
    if (!matched) {
      missingFacts.push(synonyms[0]);
    }
  }

  return {
    passed: missingFacts.length === 0,
    matchedCount: expectedFacts.length - missingFacts.length,
    totalFacts: expectedFacts.length,
    missingFacts,
  };
}
