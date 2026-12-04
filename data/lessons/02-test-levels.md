---
id: L02
title: Test levels and the test pyramid
course: intro-software-testing
---

# Test levels and the test pyramid

Unit tests check a single function or class in isolation and run in milliseconds.
Integration tests check that two or more components work together, for example a service and its database.
System tests check the complete application against its requirements.
Acceptance tests check that the system meets the needs of the user or customer before release.
The test pyramid recommends many unit tests at the base, fewer integration and API tests in the middle, and only a small number of end-to-end UI tests at the top.
UI tests sit at the top of the pyramid because they are the slowest and the most expensive to maintain.
API tests are faster and more stable than UI tests because they do not depend on page layout.
For example, a rule that calculates a late-submission penalty is best tested with unit tests, while one end-to-end test confirms that a student can submit an assignment.
