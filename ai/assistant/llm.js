import { env } from '../../utils/env.js';
import { SYSTEM_PROMPT } from './guardrails.js';

/**
 * Generate an answer from the retrieved lessons.
 * - AI_MODE=mock: deterministic extractive answerer (no API key required, ideal for PR CI).
 * - AI_MODE=live: calls OpenAI-compatible or Anthropic chat API at temperature 0.
 */
export function generateAnswer(question, retrieved) {
  if (retrieved.length === 0) {
    return Promise.resolve({
      answer: 'This topic is not covered in the Introduction to Software Testing course lessons.',
      citations: [],
      refused: false,
    });
  }

  if (env.AI_MODE === 'live') {
    return callLiveModel(question, retrieved);
  }

  const top = retrieved[0];
  const quotes = top.quotes.slice(0, 3);
  return Promise.resolve({
    answer: quotes.join(' '),
    citations: quotes.map((quote) => ({
      lessonId: top.lesson.id,
      quote,
    })),
    refused: false,
  });
}

async function callLiveModel(question, retrieved) {
  if (!env.LLM_API_KEY) {
    throw new Error('LLM_API_KEY is required when AI_MODE=live.');
  }

  const context = retrieved
    .map(
      (item) =>
        `Lesson ${item.lesson.id} (${item.lesson.title}):\n${item.lesson.sentences.join('\n')}`,
    )
    .join('\n\n');

  const userPrompt = [
    `Context lessons:\n${context}`,
    `Student question: ${question}`,
    'Respond ONLY as JSON: {"answer": string, "citations": [{"lessonId": string, "quote": string}], "refused": boolean}.',
    'Every quote must appear word for word in the cited lesson.',
  ].join('\n\n');

  const isAnthropic = env.LLM_PROVIDER === 'anthropic';
  const url = isAnthropic
    ? 'https://api.anthropic.com/v1/messages'
    : `${env.LLM_BASE_URL.replace(/\/+$/, '')}/chat/completions`;

  const headers = isAnthropic
    ? {
        'content-type': 'application/json',
        'x-api-key': env.LLM_API_KEY,
        'anthropic-version': '2023-06-01',
      }
    : {
        'content-type': 'application/json',
        authorization: `Bearer ${env.LLM_API_KEY}`,
      };

  const body = isAnthropic
    ? {
        model: env.LLM_MODEL,
        max_tokens: 500,
        temperature: 0,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }],
      }
    : {
        model: env.LLM_MODEL,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
      };

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`LLM provider HTTP ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  const text = isAnthropic ? data.content?.[0]?.text : data.choices?.[0]?.message?.content;
  return JSON.parse(text);
}
