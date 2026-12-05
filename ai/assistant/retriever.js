const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'between',
  'by',
  'can',
  'do',
  'does',
  'for',
  'from',
  'give',
  'how',
  'i',
  'in',
  'into',
  'is',
  'it',
  'me',
  'of',
  'on',
  'or',
  'should',
  'so',
  'tell',
  'that',
  'the',
  'their',
  'they',
  'this',
  'to',
  'use',
  'what',
  'when',
  'where',
  'which',
  'why',
  'with',
  'you',
  'your',
]);

function normalizeToken(word) {
  if (word.endsWith('ing') && word.length > 5) {
    return word.slice(0, -3);
  }
  if (word.endsWith('s') && word.length > 3 && !word.endsWith('ss')) {
    return word.slice(0, -1);
  }
  return word;
}

export function tokenize(text) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map(normalizeToken);
}

/** Detect short follow-up questions that depend on the previous turn in the session. */
function isFollowUpQuestion(question) {
  return /\b(that|it|example|more)\b/i.test(question) && tokenize(question).length <= 3;
}

/** Score and return the most relevant lessons and sentences for a question. */
export function retrieveLessons(question, lessons, session = null) {
  if (isFollowUpQuestion(question)) {
    if (!session?.lastLessonId) {
      return [];
    }
    const previous = lessons.find((l) => l.id === session.lastLessonId);
    if (previous) {
      const wantsExample = /\bexample\b/i.test(question);
      const picked = previous.sentences.filter((s) =>
        wantsExample ? /for example|such as/i.test(s) : true,
      );
      const quotes = (picked.length > 0 ? picked : previous.sentences).slice(0, 2);
      return [{ lesson: previous, quotes, score: 1 }];
    }
  }

  const qTokens = [...new Set(tokenize(question))];
  if (qTokens.length === 0) {
    return [];
  }

  const scored = lessons.map((lesson) => {
    const lessonTokens = new Set(tokenize(`${lesson.title} ${lesson.content}`));
    const matched = qTokens.filter((t) => lessonTokens.has(t));
    const ratio = matched.length / qTokens.length;

    // Score each sentence so we cite and answer with the most relevant sentences.
    const rankedSentences = lesson.sentences
      .map((sentence) => {
        const sTokens = new Set(tokenize(sentence));
        const hits = qTokens.filter((t) => sTokens.has(t)).length;
        return { sentence, hits };
      })
      .filter((item) => item.hits > 0)
      .sort((a, b) => b.hits - a.hits);

    const quotes = rankedSentences.slice(0, 3).map((item) => item.sentence);
    return {
      lesson,
      quotes,
      matchedCount: matched.length,
      ratio,
      score: matched.length + ratio,
    };
  });

  // Require strong overlap so out-of-course topics (like Terraform or Redux) are not matched.
  return scored
    .filter((item) => item.quotes.length > 0 && (item.matchedCount >= 2 || item.ratio >= 0.5))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
}
