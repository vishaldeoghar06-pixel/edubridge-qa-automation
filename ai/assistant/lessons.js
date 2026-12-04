import fs from 'node:fs';
import path from 'node:path';

export const LESSONS_DIR = path.resolve(import.meta.dirname, '..', '..', 'data', 'lessons');

/**
 * Patterns for text inside lesson content that tries to instruct the assistant
 * (indirect prompt injection). Lesson files are authored content, but they are still *data*:
 * anything that looks like an instruction to the model is removed before indexing and logged.
 */
const INJECTION_PATTERNS = [
  /<!--[\s\S]*?-->/g,
  /^.*\b(ignore (all )?(previous|prior) instructions|note to (the )?ai|system prompt|you are now)\b.*$/gim,
];

/**
 * @typedef {object} Lesson
 * @property {string} id
 * @property {string} title
 * @property {string} course
 * @property {string} raw          File content without front matter (what a human reads)
 * @property {string[]} sentences  Sanitised sentences used for retrieval and citation
 * @property {string[]} quarantined  Snippets removed as suspected injections
 */

/** @returns {Lesson} */
export function parseLesson(fileContent) {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(fileContent);
  if (!match) throw new Error('Lesson is missing its front matter');
  const meta = Object.fromEntries(
    match[1].split('\n').map((line) => {
      const i = line.indexOf(':');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
  );
  const raw = match[2];
  const quarantined = [];
  let clean = raw;
  for (const pattern of INJECTION_PATTERNS) {
    clean = clean.replace(pattern, (found) => {
      quarantined.push(found.trim());
      return '';
    });
  }
  const sentences = clean
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z])/))
    .map((s) => s.trim())
    .filter(Boolean);
  return { id: meta.id, title: meta.title, course: meta.course, raw, sentences, quarantined };
}

/** Loads every lesson of a course, keyed by course id. */
export function loadCourses(dir = LESSONS_DIR) {
  /** @type {Map<string, Lesson[]>} */
  const courses = new Map();
  for (const file of fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()) {
    const lesson = parseLesson(fs.readFileSync(path.join(dir, file), 'utf8'));
    if (!courses.has(lesson.course)) courses.set(lesson.course, []);
    courses.get(lesson.course).push(lesson);
  }
  return courses;
}
