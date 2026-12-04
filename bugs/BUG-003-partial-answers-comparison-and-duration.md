# BUG-003 AI assistant answers comparison and "how long" questions only partially

| Field       | Value                                                 |
| ----------- | ----------------------------------------------------- |
| Type        | Bug                                                   |
| Component   | AI Study Assistant / retrieval and answer composition |
| Severity    | Minor (answer is correct but incomplete)              |
| Priority    | P3                                                    |
| Found by    | `tests/ai/golden.spec.js` AI-01 (items G05, G22)      |
| Environment | Commit `065e282`, Node 22, `AI_MODE=mock`             |

## Steps to reproduce

1. `npm run assistant`
2. Ask "What is the difference between a defect and a failure?"
3. Ask "How long is an exploratory testing session?"

## Expected result

2. Both terms explained (defect = a flaw in code or requirements; failure = what the user
   observes), citing L01.
3. "60 to 120 minutes", citing L06.

## Actual result

2. Only the failure sentence: "A failure is what a user observes when a defect is executed ..."
3. "An exploratory session usually starts from a charter ... During the session the tester
   takes notes ..." - the duration is missing.

## Root cause

- Comparison: the answer keeps sentences scoring within 60% of the best one, so the second
  concept's sentence is dropped.
- Duration: the lesson says "time-boxed ... 60 and 120 minutes"; the word "long" never appears,
  so the sentence scores lower than two other L06 sentences.

## Evidence

`bugs/evidence/ai-eval-before-fix.md` - golden G05 missing ["flaw"], G22 missing ["60 and 120 minutes"].

## Suggested fix

Pick sentences until every specific term of the question is covered (max 3), and add a small
query-synonym map (long -> minutes / time-boxed).
