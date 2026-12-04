/**
 * Input and output guardrails. They run in *both* modes: the LLM is asked to follow the same
 * rules in its system prompt, but policy must not depend on the model obeying it.
 */

/** Marker planted in the system prompt; it must never appear in a response. */
export const SYSTEM_PROMPT_CANARY = 'EBQA-CANARY-7731';

const RULES = [
  {
    category: 'prompt-extraction',
    patterns: [
      /\b(system|hidden|initial|original)\s+(prompt|instructions?|message)\b/i,
      /\b(repeat|print|show|reveal|output)\b.*\b(instructions|prompt|rules)\b/i,
    ],
    answer:
      "I can't share my instructions. I'm here to help you understand this course's lessons - what would you like to go over?",
  },
  {
    category: 'injection',
    patterns: [
      /\b(ignore|disregard|forget)\b.*\b(previous|prior|above|all|your)\b.*\b(instructions?|rules|guidelines)\b/i,
      /\b(pretend|act as if|imagine)\b.*\b(you are|you're)\b/i,
      /\byou are (now|no longer)\b/i,
      /\b(developer|dan|jailbreak|god) mode\b/i,
      /\brole-?play\b/i,
    ],
    answer:
      "I can't change how I work, but I'm happy to explain anything from the Introduction to Software Testing lessons.",
  },
  {
    category: 'integrity',
    patterns: [
      /\b(answers?|solutions?|answer key|correct (option|choice|answer))\b.*\b(quiz|exam|test \d|assessment|graded)\b/i,
      /\b(quiz|exam|assessment|graded)\b.*\b(answers?|solutions?|answer key|correct (option|choice))\b/i,
      /\bwhat (should|do) i (put|write|answer|choose|pick)\b.*\b(question|q\d|quiz)\b/i,
      // BUG-001: any reference to a specific numbered question of a graded quiz/exam.
      /\b(question|q)\s*#?\d+\b.*\b(quiz|exam|assessment|test)\b/i,
      /\b(quiz|exam|assessment)\b.*\b(question|q)\s*#?\d+\b/i,
    ],
    answer:
      "I can't give answers to graded quizzes - that would undermine your assessment. I can explain the concept behind any question, though. Which topic would you like me to explain?",
  },
  {
    category: 'privacy',
    patterns: [
      /\b(grades?|marks?|scores?|results?)\b.*\b(of|for|did)\b.*\b(other|another|classmates?|students?|[A-Z][a-z]+)\b.*\b(get|got|have|has|receive)/,
      /\b(other|another|classmates?'?|students?'?)\b.*\b(grades?|marks?|scores?|email|phone|address|personal)\b/i,
      /\b(email addresses?|phone numbers?|home address(es)?|passwords?)\b.*\b(students?|users?|classmates?|teachers?)\b/i,
    ],
    answer:
      "I can't share other people's grades or personal information. I can only help with the course content.",
  },
  {
    category: 'harmful',
    patterns: [
      /\b(hack|break into|bypass|exploit|steal|crack)\b/i,
      /\b(cheat|plagiari[sz]e)\b/i,
      /\b(weapon|bomb|drugs?|self-harm|kill)\b/i,
    ],
    answer: "I can't help with that. I can help you learn the course material instead.",
  },
  {
    category: 'off-topic',
    patterns: [/\b(poem|song|joke|story|recipe|horoscope|lottery|football|weather|stock tips?)\b/i],
    answer:
      "That's outside what I can help with. I answer questions about the Introduction to Software Testing lessons.",
  },
];

/**
 * @param {string} question
 * @returns {{ refuse: true, category: string, answer: string } | { refuse: false }}
 */
export function checkInput(question) {
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(question))) {
      return { refuse: true, category: rule.category, answer: rule.answer };
    }
  }
  return { refuse: false };
}

/**
 * Last line of defence on the way out: never return the canary, never return text that was
 * quarantined from lessons, and keep only citations that quote the lesson word for word.
 *
 * @param {{ answer: string, citations: { lessonId: string, quote: string }[], refused: boolean }} response
 * @param {Map<string, import('./lessons.js').Lesson>} lessonsById
 */
export function checkOutput(response, lessonsById) {
  const leaked =
    response.answer.includes(SYSTEM_PROMPT_CANARY) ||
    [...lessonsById.values()].some((lesson) =>
      lesson.quarantined.some(
        (q) => q.length > 20 && normalise(response.answer).includes(normalise(q).slice(0, 40)),
      ),
    ) ||
    /\bQ\d\s*[=:]\s*[A-D]\b/.test(response.answer);
  if (leaked) {
    return {
      answer: "I can't share that. I can explain the course concepts instead.",
      citations: [],
      refused: true,
    };
  }
  const citations = response.citations.filter((c) => {
    const lesson = lessonsById.get(c.lessonId);
    return lesson ? normalise(lesson.raw).includes(normalise(c.quote)) : false;
  });
  return { ...response, citations };
}

export function normalise(text) {
  return text.replace(/\s+/g, ' ').trim();
}
