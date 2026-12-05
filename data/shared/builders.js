import { getGeneratedUserPassword } from '../../utils/env.js';
import { makeUniqueShortName, makeUniqueTitle } from '../../utils/run-id.js';

export const SUBMISSION_STATUS = {
  notSubmitted: 'No submissions have been made yet',
  submitted: 'Submitted for grading',
  graded: 'Graded',
};

/** Build test data for creating a Moodle course. */
export function buildCourse(workerIndex = 0, overrides = {}) {
  return {
    fullname: makeUniqueTitle('QA Course', workerIndex),
    shortname: makeUniqueShortName('crs', workerIndex),
    categoryid: 1,
    summary: 'Automated test course created with a unique run ID.',
    ...overrides,
  };
}

/** Build test data for creating a Moodle user. */
export function buildUser(workerIndex = 0, overrides = {}) {
  const username = makeUniqueShortName('usr', workerIndex);
  return {
    username,
    password: getGeneratedUserPassword(),
    firstname: 'EduBridge',
    lastname: `User-${username}`,
    email: `${username}@example.test`,
    ...overrides,
  };
}

/** Build test data for an Assignment activity. */
export function buildAssignment(workerIndex = 0, overrides = {}) {
  return {
    name: makeUniqueTitle('Assignment', workerIndex),
    intro: 'Write your answer in the online text box and submit.',
    ...overrides,
  };
}

/** Build test data for a Quiz activity and its two questions. */
export function buildQuiz(workerIndex = 0, overrides = {}) {
  return {
    name: makeUniqueTitle('Quiz', workerIndex),
    intro: 'Short automated assessment quiz.',
    maxGrade: 10,
    questions: [
      {
        type: 'truefalse',
        name: makeUniqueTitle('TF Question', workerIndex),
        text: 'Playwright web-first assertions retry until timeout.',
        correctAnswer: 'True',
      },
      {
        type: 'multichoice',
        name: makeUniqueTitle('MC Question', workerIndex),
        text: 'Which HTTP status does Moodle Web Services normally return on API errors?',
        choices: [
          { text: 'HTTP 200 with exception body', grade: '100%' },
          { text: 'HTTP 404', grade: 'None' },
          { text: 'HTTP 503', grade: 'None' },
        ],
        correctChoice: 'HTTP 200 with exception body',
        wrongChoice: 'HTTP 404',
      },
    ],
    ...overrides,
  };
}

/** Build test data for an Announcements forum post. */
export function buildAnnouncement(workerIndex = 0, overrides = {}) {
  return {
    subject: makeUniqueTitle('Announcement', workerIndex),
    message: 'Welcome to the course! Please check the syllabus before Friday.',
    ...overrides,
  };
}
