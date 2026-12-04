/**
 * Small, deterministic BM25 retriever over lesson sentences. Deterministic retrieval is what
 * makes mock mode reproducible, and it is also used in live mode to pick the context the LLM
 * sees (the LLM never sees whole lessons it does not need).
 */

const STOPWORDS = new Set(
  `a an the and or but if of to in on at for from by with without as is are was were be been being
  it its this that these those there here what which who whom whose when where why how do does did
  can could should would will shall may might must i me my you your we our they their he she his her
  them not no yes than then so such about into over under between also only very more most less
  give tell show explain describe mean means meaning please some any each one two example
  difference differences between compare versus vs
  ok okay let us lets`.split(/\s+/),
);

/** Words present in almost every lesson of this course: they never prove a topic is covered. */
const DOMAIN_GENERIC = new Set([
  'test',
  'testing',
  'tests',
  'tested',
  'software',
  'course',
  'lesson',
  'use',
  'used',
  'good',
]);

/**
 * BUG-003: tiny query-side synonym map for words students use that the lessons do not
 * ("how long" vs "time-boxed ... minutes"). Expanded terms count for scoring and coverage.
 */
const QUERY_SYNONYMS = {
  long: ['minute', 'time-box', 'duration'],
  duration: ['minute', 'time-box'],
  cost: ['cheaper', 'expensive'],
};

export function stem(word) {
  return word
    .replace(/(ies)$/, 'y')
    .replace(/(sses)$/, 'ss')
    .replace(/([^s])s$/, '$1')
    .replace(/(ing|ed)$/, '')
    .replace(/(.)\1$/, '$1');
}

export function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [])
    .filter((t) => !STOPWORDS.has(t))
    .map(stem);
}

const GENERIC_STEMS = new Set([...DOMAIN_GENERIC].map(stem));

/**
 * @typedef {{ lessonId: string, lessonTitle: string, text: string, score: number, coverage: number, matchedTerms: string[], definesTerms: string[] }} Hit
 */
/** Text before the main verb of a definition-style sentence; empty for conditionals. */
function subjectOf(sentence) {
  if (/^(if|when|for example|because)\b/i.test(sentence)) return '';
  const match = /^([^;]{0,40}?)\s(is|are|describes|asks|checks|tests)\s/i.exec(sentence);
  return match ? match[1] : '';
}

export class Retriever {
  /** @param {import('./lessons.js').Lesson[]} lessons */
  constructor(lessons) {
    this.docs = lessons.flatMap((lesson) =>
      lesson.sentences.map((text) => ({
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        text,
        terms: tokenize(`${lesson.title} ${text}`),
      })),
    );
    this.avgLen = this.docs.reduce((n, d) => n + d.terms.length, 0) / Math.max(this.docs.length, 1);
    this.df = new Map();
    for (const doc of this.docs)
      for (const t of new Set(doc.terms)) this.df.set(t, (this.df.get(t) ?? 0) + 1);
  }

  idf(term) {
    const df = this.df.get(term) ?? 0;
    return Math.log(1 + (this.docs.length - df + 0.5) / (df + 0.5));
  }

  /**
   * @param {string} query
   * @param {{ limit?: number, boost?: RegExp }} [options]  `boost` favours sentences matching it
   * @returns {Hit[]}
   */
  search(query, { limit = 3, boost } = {}) {
    const asked = [...new Set(tokenize(query))];
    const expansions = asked.flatMap((t) => (QUERY_SYNONYMS[t] ?? []).map(stem));
    const qTerms = [...new Set([...asked, ...expansions])];
    const specific = asked.filter((t) => !GENERIC_STEMS.has(t));
    const k1 = 1.4;
    const b = 0.75;
    return this.docs
      .map((doc) => {
        let score = 0;
        for (const t of qTerms) {
          const tf = doc.terms.filter((x) => x === t).length;
          if (!tf) continue;
          score +=
            (this.idf(t) * tf * (k1 + 1)) /
            (tf + k1 * (1 - b + (b * doc.terms.length) / this.avgLen));
        }
        if (boost && boost.test(doc.text)) score *= 1.5;
        const hasTerm = (t) =>
          doc.terms.includes(t) ||
          (QUERY_SYNONYMS[t] ?? []).some((x) => doc.terms.includes(stem(x)));
        // BUG-002: a question made only of generic words must match all of them instead.
        const basis = specific.length ? specific : asked;
        const matchedTerms = basis.filter(hasTerm);
        const coverage = basis.length ? matchedTerms.length / basis.length : 0;
        return {
          lessonId: doc.lessonId,
          lessonTitle: doc.lessonTitle,
          text: doc.text,
          score,
          coverage,
          matchedTerms,
          // Terms in the sentence's subject ("A defect, also called a bug, is ...") - the
          // sentence *defines* them, rather than just mentioning them.
          definesTerms: matchedTerms.filter((t) => tokenize(subjectOf(doc.text))[0] === t),
        };
      })
      .filter((hit) => hit.score > 0)
      .sort((a, b2) => b2.score - a.score || a.text.localeCompare(b2.text))
      .slice(0, limit);
  }
}
