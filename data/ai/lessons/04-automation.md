# L04: Test Automation Principles

Every automated test must be independent so it can run alone, in any order, and in parallel across workers.
Tests should create their own uniquely prefixed test data through the API and clean up that data afterwards instead of relying on shared pre-existing records.
Flaky tests fail intermittently without product changes, usually because of hard waits like sleep, shared mutable data, or environment timing.
Web-first assertions replace fixed sleep calls by automatically retrying a locator condition until it passes or reaches a timeout.
The Page Object Model separates page locators and user actions into reusable page classes so UI layout changes only require updating one file.
User-facing locators such as role, label, and placeholder are preferred over fragile CSS paths because they match how users interact with the page.
