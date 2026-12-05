/** Reusable navigation component for Moodle's top navbar and drawers. */
export class NavigationDrawer {
  constructor(page) {
    this.page = page;
    this.dashboardLink = page
      .getByRole('menuitem', { name: 'Dashboard' })
      .or(page.getByRole('link', { name: 'Dashboard' }));
    this.myCoursesLink = page
      .getByRole('menuitem', { name: 'My courses' })
      .or(page.getByRole('link', { name: 'My courses' }));
    this.siteAdminLink = page
      .getByRole('menuitem', { name: 'Site administration' })
      .or(page.getByRole('link', { name: 'Site administration' }));
  }

  async goToDashboard() {
    await this.dashboardLink.first().click();
  }

  async goToMyCourses() {
    await this.myCoursesLink.first().click();
  }

  async goToSiteAdmin() {
    await this.siteAdminLink.first().click();
  }
}
