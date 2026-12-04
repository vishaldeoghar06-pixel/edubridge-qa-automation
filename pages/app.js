import { LoginPage } from './login-page.js';
import { DashboardPage, ProfilePage } from './dashboard-page.js';
import { MyCoursesPage } from './my-courses-page.js';
import {
  CoursePage,
  CourseSearchPage,
  CourseSettingsPage,
  ParticipantsPage,
} from './course-pages.js';
import { AssignmentFormPage, PageFormPage, QuizFormPage } from './activity-forms.js';
import { AssignmentPage, GraderPage, GradesReportPage } from './assignment-pages.js';
import { QuizAttemptPage, QuizEditPage } from './quiz-pages.js';
import { AnnouncementsPage } from './forum-page.js';

/**
 * Every page object for one browser page, created on first use. Fixtures hand tests one App per
 * role (`asTeacher`, `asStudent`...), so a two-role journey reads as
 * `teacher.grader.gradeWithFeedback(...)` then `student.grades.expectGrade(...)`.
 */
export class App {
  cache = new Map();
  constructor(page) {
    this.page = page;
  }

  get(key, create) {
    if (!this.cache.has(key)) this.cache.set(key, create());
    return this.cache.get(key);
  }

  get login() {
    return this.get('login', () => new LoginPage(this.page));
  }

  get dashboard() {
    return this.get('dashboard', () => new DashboardPage(this.page));
  }

  get profile() {
    return this.get('profile', () => new ProfilePage(this.page));
  }

  get myCourses() {
    return this.get('myCourses', () => new MyCoursesPage(this.page));
  }

  get course() {
    return this.get('course', () => new CoursePage(this.page));
  }

  get courseSettings() {
    return this.get('courseSettings', () => new CourseSettingsPage(this.page));
  }

  get courseSearch() {
    return this.get('courseSearch', () => new CourseSearchPage(this.page));
  }

  get participants() {
    return this.get('participants', () => new ParticipantsPage(this.page));
  }

  get assignmentForm() {
    return this.get('assignmentForm', () => new AssignmentFormPage(this.page));
  }

  get pageForm() {
    return this.get('pageForm', () => new PageFormPage(this.page));
  }

  get quizForm() {
    return this.get('quizForm', () => new QuizFormPage(this.page));
  }

  get assignment() {
    return this.get('assignment', () => new AssignmentPage(this.page));
  }

  get grader() {
    return this.get('grader', () => new GraderPage(this.page));
  }

  get grades() {
    return this.get('grades', () => new GradesReportPage(this.page));
  }

  get quizEdit() {
    return this.get('quizEdit', () => new QuizEditPage(this.page));
  }

  get quizAttempt() {
    return this.get('quizAttempt', () => new QuizAttemptPage(this.page));
  }

  get announcements() {
    return this.get('announcements', () => new AnnouncementsPage(this.page));
  }
}
