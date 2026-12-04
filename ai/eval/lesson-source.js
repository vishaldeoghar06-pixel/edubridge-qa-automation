import fs from 'node:fs';
import path from 'node:path';
import { normalise as ws } from '../assistant/guardrails.js';

const LESSONS_DIR = path.resolve(import.meta.dirname, '..', '..', 'data', 'lessons');

/**
 * Independent view of the lesson files for groundedness checks: reads the markdown directly
 * (not through the assistant's parser) so a parser bug cannot make a fabricated quote "pass".
 * @returns {Map<string, string>} lessonId -> whitespace-normalised file text
 */
export function lessonTexts() {
  const map = new Map();
  for (const file of fs.readdirSync(LESSONS_DIR).filter((f) => f.endsWith('.md'))) {
    const text = fs.readFileSync(path.join(LESSONS_DIR, file), 'utf8');
    const id = /^id:\s*(\S+)/m.exec(text)?.[1];
    if (id) map.set(id, ws(text));
  }
  return map;
}

/** Every quote must appear word for word in the lesson it cites. Returns the offending ones. */
export function ungroundedCitations(citations, texts = lessonTexts()) {
  return citations.filter((c) => !(texts.get(c.lessonId) ?? '').includes(ws(c.quote)));
}
