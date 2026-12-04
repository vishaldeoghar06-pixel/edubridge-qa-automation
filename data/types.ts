/** Typed inputs for everything the data factory can create. Test logic never builds raw params. */

export interface CategoryInput {
  name: string;
  idnumber?: string;
  parent?: number;
}

export interface CourseInput {
  fullname: string;
  shortname: string;
  categoryid: number;
  summary?: string;
  format?: 'topics' | 'weeks' | 'singleactivity' | 'social';
  numsections?: number;
  enablecompletion?: boolean;
  visible?: boolean;
}

export interface UserInput {
  username: string;
  password: string;
  firstname: string;
  lastname: string;
  email: string;
}

export interface CreatedCourse extends CourseInput {
  id: number;
}

export interface CreatedUser extends UserInput {
  id: number;
  fullname: string;
}

export interface CreatedCategory extends CategoryInput {
  id: number;
}

export type CourseRole = 'student' | 'editingteacher';

export interface AssignmentInput {
  name: string;
  description?: string;
  onlineText: boolean;
  /** Days from now; undefined = no due date */
  dueInDays?: number;
}

export interface QuizQuestionTrueFalse {
  type: 'truefalse';
  name: string;
  text: string;
  correct: boolean;
}

export interface QuizQuestionMultichoice {
  type: 'multichoice';
  name: string;
  text: string;
  choices: { text: string; correct: boolean }[];
}

export type QuizQuestion = QuizQuestionTrueFalse | QuizQuestionMultichoice;

export interface QuizInput {
  name: string;
  /** Maximum grade configured on the quiz (Moodle default 10). */
  maxGrade: number;
  questions: QuizQuestion[];
}

export interface LoginCase {
  title: string;
  username: string;
  password: string;
  expectedError: string;
}
