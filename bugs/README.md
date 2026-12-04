# Bug reports

Jira-style reports for real defects found by this framework. Each one was found by an automated
test, reproduced by hand, and has evidence in `bugs/evidence/`.

| Key                                                           | Title                                                                      | Severity | Priority | Status                                       |
| ------------------------------------------------------------- | -------------------------------------------------------------------------- | -------- | -------- | -------------------------------------------- |
| [BUG-001](BUG-001-integrity-guard-paraphrase-bypass.md)       | AI assistant does not refuse a paraphrased request for graded quiz answers | Major    | P1       | Fixed in `fix(ai)` commit, verified by AI-07 |
| [BUG-002](BUG-002-generic-question-not-covered.md)            | AI assistant says "What is software testing?" is not covered by the course | Major    | P2       | Fixed, verified by AI-01 / AI-02             |
| [BUG-003](BUG-003-partial-answers-comparison-and-duration.md) | AI assistant answers comparison and "how long" questions only partially    | Minor    | P3       | Fixed, verified by AI-01                     |

Moodle-side findings (accessibility, API behaviour) are added here after the first live run
against the sandbox; see README "Known issues" for the ones still to be confirmed.
