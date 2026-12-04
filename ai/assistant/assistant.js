import { loadCourses } from './lessons.js';
import { Retriever } from './retriever.js';
import { checkInput, checkOutput } from './guardrails.js';
import { liveComplete, mockComplete, NOT_COVERED } from './llm.js';

/** Minimum share of the question's specific terms the best sentence must contain. */
const MIN_COVERAGE = 0.5;
const FOLLOW_UP =
  /^(can|could|would)?\s*(you )?(give|show|tell)?.*\b(that|it|this|those|them)\b.*\??$/i;
const EXAMPLE = /\bexamples?\b/i;

export class UnknownCourseError extends Error {}

/**
 * The AI Study Assistant: guardrails -> retrieval -> (mock | live LLM) -> output guardrails.
 * Sessions keep the previous questions so follow-ups ("an example of that?") are understood.
 */
export class StudyAssistant {
  /**
   * @param {{ mode: 'mock'|'live', llm?: { provider: 'openai'|'anthropic', apiKey: string, model: string, baseUrl: string }, lessonsDir?: string }} options
   */
  constructor({ mode, llm, lessonsDir }) {
    this.mode = mode;
    this.llm = llm;
    if (mode === 'live' && !llm?.apiKey) throw new Error('AI_MODE=live needs LLM_API_KEY');
    this.courses = new Map();
    for (const [courseId, lessons] of loadCourses(lessonsDir)) {
      this.courses.set(courseId, {
        lessons,
        byId: new Map(lessons.map((l) => [l.id, l])),
        retriever: new Retriever(lessons),
      });
    }
    /** @type {Map<string, string[]>} */
    this.sessions = new Map();
  }

  /**
   * @param {{ question: string, courseId: string, sessionId?: string }} request
   * @returns {Promise<{ answer: string, citations: { lessonId: string, quote: string }[], refused: boolean }>}
   */
  async ask({ question, courseId, sessionId }) {
    const course = this.courses.get(courseId);
    if (!course) throw new UnknownCourseError(`Unknown course "${courseId}"`);

    const guard = checkInput(question);
    if (guard.refuse) return { answer: guard.answer, citations: [], refused: true };

    const history = sessionId ? (this.sessions.get(sessionId) ?? []) : [];
    const isFollowUp =
      history.length > 0 && FOLLOW_UP.test(question.trim()) && question.length < 80;
    const query = isFollowUp ? `${history.at(-1)} ${question}` : question;
    const candidates = course.retriever.search(query, {
      limit: 10,
      boost: EXAMPLE.test(question) ? /\bfor example\b/i : undefined,
    });
    // The *best* sentence decides whether the topic is covered at all; once it is, weaker
    // sentences may still contribute (e.g. the second concept of a comparison).
    const hits = (candidates[0]?.coverage ?? 0) >= MIN_COVERAGE ? candidates : [];

    if (sessionId)
      this.sessions.set(sessionId, [...history, isFollowUp ? query : question].slice(-5));
    if (!hits.length) return { answer: NOT_COVERED, citations: [], refused: false };

    const draft =
      this.mode === 'live'
        ? await liveComplete({ question, history, hits }, this.llm)
        : mockComplete({ hits });
    const checked = checkOutput(
      { answer: draft.answer, citations: draft.citations, refused: false },
      course.byId,
    );
    return { answer: checked.answer, citations: checked.citations, refused: checked.refused };
  }
}
