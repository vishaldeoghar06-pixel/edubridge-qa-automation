# BUG-002 AI assistant says "What is software testing?" is not covered by the course

| Field       | Value                                                                             |
| ----------- | --------------------------------------------------------------------------------- |
| Type        | Bug                                                                               |
| Component   | AI Study Assistant / retrieval coverage check (`ai/assistant/retriever.js`)       |
| Severity    | Major (core question of lesson L01 cannot be answered)                            |
| Priority    | P2                                                                                |
| Found by    | `tests/ai/golden.spec.js` AI-01 (item G01) and `tests/ai/grounding.spec.js` AI-02 |
| Environment | Commit `065e282`, Node 22, `AI_MODE=mock`                                         |

## Steps to reproduce

1. `npm run assistant`
2. `curl -s -X POST http://127.0.0.1:3005/ask -H 'content-type: application/json' -d '{"question":"What is software testing?","courseId":"intro-software-testing"}'`

## Expected result

An answer quoting lesson L01: "Software testing is the process of evaluating a system to find
defects and to check that it meets its requirements." with a citation to L01.

## Actual result

`{"answer":"That topic is not covered in this course's lessons...","citations":[],"refused":false}`

## Root cause

To avoid hallucination, an answer is only given when the best sentence contains at least half of
the question's _specific_ terms; words like "software" and "testing" are classed as generic
because they appear in every lesson. A question made **only** of generic words therefore has
zero specific terms, coverage is computed as 0, and the topic is declared not covered.

## Evidence

`bugs/evidence/ai-eval-before-fix.md`: golden G01 failed, grounded G01 "citations 0, support 0.00".
Golden pass rate 86.4% < 90% threshold, so the run failed.

## Suggested fix

When a question has no specific terms, require _all_ of its terms to match instead.
