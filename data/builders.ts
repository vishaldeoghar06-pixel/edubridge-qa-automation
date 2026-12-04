import { runMarker, uniqueId } from '../utils/run-id';
import { generatedUserPassword } from '../utils/env';
import type { AssignmentInput, CategoryInput, CourseInput, QuizInput, UserInput } from './types';

/**
 * Builders return complete, valid, *unique* inputs. Tests override only what they care about,
 * which keeps intent visible ("a course with completion enabled") and data collision-free on the
 * shared sandbox: every name carries the run marker and a per-worker unique id.
 */
export function buildCategory(
  workerIndex: number,
  overrides: Partial<CategoryInput> = {},
): CategoryInput {
  const id = uniqueId(workerIndex);
  return { name: `${runMarker} Category ${id}`, idnumber: id, ...overrides };
}

export function buildCourse(
  workerIndex: number,
  categoryid: number,
  overrides: Partial<CourseInput> = {},
): CourseInput {
  const id = uniqueId(workerIndex);
  return {
    fullname: `${runMarker} Course ${id}`,
    shortname: id,
    categoryid,
    summary: 'Created by the EduBridge automation framework. Safe to delete.',
    format: 'topics',
    numsections: 3,
    enablecompletion: false,
    ...overrides,
  };
}

export function buildUser(workerIndex: number, overrides: Partial<UserInput> = {}): UserInput {
  const id = uniqueId(workerIndex);
  return {
    username: id,
    password: generatedUserPassword(),
    firstname: 'Auto',
    lastname: `Learner ${id.slice(-6)}`,
    // example.com is reserved (RFC 2606): no mail ever leaves the sandbox for a real person.
    email: `${id}@example.com`,
    ...overrides,
  };
}

export function buildAssignment(
  workerIndex: number,
  overrides: Partial<AssignmentInput> = {},
): AssignmentInput {
  return {
    name: `Essay ${uniqueId(workerIndex).slice(-8)}`,
    description: 'Write one paragraph about why tests should be independent.',
    onlineText: true,
    dueInDays: 7,
    ...overrides,
  };
}

/** Two-question quiz used by the teacher-creates and student-attempts journeys. */
export function buildQuiz(workerIndex: number, overrides: Partial<QuizInput> = {}): QuizInput {
  return {
    name: `Quiz ${uniqueId(workerIndex).slice(-8)}`,
    maxGrade: 10,
    questions: [
      {
        type: 'truefalse',
        name: 'TF independence',
        text: 'Automated tests should be able to run in any order.',
        correct: true,
      },
      {
        type: 'multichoice',
        name: 'MC pyramid',
        text: 'Which layer of the test pyramid should contain the most tests?',
        choices: [
          { text: 'Unit tests', correct: true },
          { text: 'End-to-end UI tests', correct: false },
          { text: 'Manual exploratory tests', correct: false },
        ],
      },
    ],
    ...overrides,
  };
}

/**
 * Expected quiz grade computed from the quiz settings rather than hard-coded:
 * each question carries the default mark of 1, the grade is scaled to `maxGrade`.
 */
export function expectedQuizGrade(quiz: QuizInput, correctAnswers: number): number {
  const marksPerQuestion = 1;
  const total = quiz.questions.length * marksPerQuestion;
  return (correctAnswers * marksPerQuestion * quiz.maxGrade) / total;
}
