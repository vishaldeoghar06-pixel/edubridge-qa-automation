/**
 * Shapes of the test data the factory and builders produce. Test logic never builds raw
 * Moodle params; it works with these objects. Declared as JSDoc typedefs so editors (and
 * `npm run typecheck`) can check usages in plain JavaScript.
 *
 * @typedef {object} CategoryInput
 * @property {string} name
 * @property {string} [idnumber]
 * @property {number} [parent]
 *
 * @typedef {object} CourseInput
 * @property {string} fullname
 * @property {string} shortname
 * @property {number} categoryid
 * @property {string} [summary]
 * @property {'topics'|'weeks'|'singleactivity'|'social'} [format]
 * @property {number} [numsections]
 * @property {boolean} [enablecompletion]
 * @property {boolean} [visible]
 *
 * @typedef {object} UserInput
 * @property {string} username
 * @property {string} password
 * @property {string} firstname
 * @property {string} lastname
 * @property {string} email
 *
 * @typedef {CourseInput & { id: number }} CreatedCourse
 * @typedef {UserInput & { id: number, fullname: string }} CreatedUser
 * @typedef {CategoryInput & { id: number }} CreatedCategory
 *
 * @typedef {'student'|'editingteacher'} CourseRole
 *
 * @typedef {object} AssignmentInput
 * @property {string} name
 * @property {string} [description]
 * @property {boolean} onlineText
 * @property {number} [dueInDays]  Days from now; undefined = no due date
 *
 * @typedef {object} QuizQuestionTrueFalse
 * @property {'truefalse'} type
 * @property {string} name
 * @property {string} text
 * @property {boolean} correct
 *
 * @typedef {object} QuizQuestionMultichoice
 * @property {'multichoice'} type
 * @property {string} name
 * @property {string} text
 * @property {{ text: string, correct: boolean }[]} choices
 *
 * @typedef {QuizQuestionTrueFalse | QuizQuestionMultichoice} QuizQuestion
 *
 * @typedef {object} QuizInput
 * @property {string} name
 * @property {number} maxGrade  Maximum grade configured on the quiz (Moodle default 10)
 * @property {QuizQuestion[]} questions
 */

export {};
