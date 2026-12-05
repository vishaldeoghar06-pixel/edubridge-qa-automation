# L02: Test Levels and the Test Pyramid

The test pyramid organizes automated tests into three main layers: unit tests at the base, API or integration tests in the middle, and end-to-end UI tests at the top.
Unit tests isolate a single function or class in memory and run in milliseconds without external services.
Integration and API tests verify how components communicate over REST endpoints, schemas, and databases.
End-to-end UI tests simulate real user journeys in a browser, so teams keep them fewer in number because they are slower to run and maintain.
A smoke suite is a small set of high-risk checks that runs on every build to confirm the application is stable enough for further testing.
Regression testing re-runs existing tests after code changes to verify that working features did not break.
