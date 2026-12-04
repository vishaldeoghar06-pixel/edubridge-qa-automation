---
id: L04
title: Test automation and flaky tests
course: intro-software-testing
---

# Test automation and flaky tests

Test automation uses code to execute tests and compare actual results with expected results.
Good candidates for automation are tests that run often, such as regression tests run on every pull request.
A flaky test is a test that sometimes passes and sometimes fails without any change to the code.
Common causes of flaky tests are hard-coded waits, shared test data and dependence on the order in which tests run.
Instead of a fixed sleep, a reliable test waits for a condition, such as an element becoming visible.
Each automated test should create its own test data and clean it up afterwards so that tests stay independent.
The Page Object Model keeps locators and page actions in one class per page, so a change to the page only needs one fix.
Retries can hide flaky tests, so a test that only passes on retry should be investigated rather than ignored.
