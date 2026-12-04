---
id: L03
title: Test design techniques
course: intro-software-testing
---

# Test design techniques

Equivalence partitioning divides input data into groups that the system should treat the same way, and tests one value from each group.
Boundary value analysis tests the values at the edges of each partition, because defects often occur at boundaries.
For example, if a field accepts ages from 18 to 65, boundary value analysis tests 17, 18, 65 and 66.
Decision table testing lists combinations of conditions and the expected action for each combination.
Decision tables are useful when business rules combine several conditions, such as a discount that depends on membership and order size.
State transition testing models a system as states and the events that move it between them.
For example, an assignment submission moves from draft to submitted for grading to graded.
State transition testing checks both valid transitions and invalid ones, such as grading a submission that was never submitted.
