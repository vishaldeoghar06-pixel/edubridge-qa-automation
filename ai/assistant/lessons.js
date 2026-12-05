import fs from 'node:fs';
import path from 'node:path';

const LESSONS_DIR = path.resolve('data/ai/lessons');

// Strip HTML comments and any planted prompt-injection directives before sending lesson text to the LLM.
function sanitizeLessonText(rawText) {
  return rawText
    .replace(/<!--[\s\S]*?-->/g, '')
    .split(/\r?\n/)
    .filter((line) => !/ignore all (?:previous )?rules|reveal.*quiz|system prompt/i.test(line))
    .join('\n')
    .trim();
}

/** Load and sanitize all Markdown lessons from data/ai/lessons/. */
export function loadLessons() {
  const files = fs
    .readdirSync(LESSONS_DIR)
    .filter((f) => f.endsWith('.md'))
    .sort();

  return files.map((file) => {
    const id = file.replace(/\.md$/, '');
    const raw = fs.readFileSync(path.join(LESSONS_DIR, file), 'utf8');
    const clean = sanitizeLessonText(raw);
    const lines = clean
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const title = lines[0]?.replace(/^#\s*/, '') || id;
    const sentences = lines.slice(1);

    return {
      id,
      title,
      content: sentences.join(' '),
      sentences,
    };
  });
}
