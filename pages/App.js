import { AssignmentPage } from './AssignmentPage.js';
import { CoursePage } from './CoursePage.js';
import { DashboardPage } from './DashboardPage.js';
import { ForumPage } from './ForumPage.js';
import { GradesPage } from './GradesPage.js';
import { LoginPage } from './LoginPage.js';
import { MyCoursesPage } from './MyCoursesPage.js';
import { QuizPage } from './QuizPage.js';

/** Groups all page objects for a single Playwright Page instance. */
export class App {
  constructor(page) {
    this.page = page;
    this.login = new LoginPage(page);
    this.dashboard = new DashboardPage(page);
    this.myCourses = new MyCoursesPage(page);
    this.course = new CoursePage(page);
    this.assignment = new AssignmentPage(page);
    this.quiz = new QuizPage(page);
    this.forum = new ForumPage(page);
    this.grades = new GradesPage(page);
  }
}
