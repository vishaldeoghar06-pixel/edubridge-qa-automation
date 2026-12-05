# L03: Test Design Techniques

Equivalence partitioning divides input data into valid and invalid groups where values in the same group behave similarly, so testing one representative value covers the whole partition.
Boundary value analysis targets values at and just outside the edges of an input range, such as minimum, maximum, maximum minus one, and maximum plus one, because off-by-one bugs cluster at boundaries.
For example, if a course name allows 1 to 254 characters, boundary values include 0, 1, 254, and 255 characters.
Decision table testing maps combinations of boolean conditions to expected actions so complex business rules are tested without missing combinations.
State transition testing checks valid and invalid transitions between system states, such as an assignment moving from No attempt to Submitted for grading and then Graded.
