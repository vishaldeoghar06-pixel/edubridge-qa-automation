import { FormValidation } from '../components/FormValidation.js';
import { NavigationDrawer } from '../components/NavigationDrawer.js';
import { UserMenu } from '../components/UserMenu.js';

/** Base class for all page objects. Shares common layout components and tour handling. */
export class BasePage {
  constructor(page) {
    this.page = page;
    this.nav = new NavigationDrawer(page);
    this.userMenu = new UserMenu(page);
    this.validation = new FormValidation(page);
    this.#registerTourDismissHandler();
  }

  /** Automatically close Moodle's user-tour popup if it blocks an interaction. */
  #registerTourDismissHandler() {
    const endTourButton = this.page.getByRole('button', { name: 'End tour' });
    this.page.addLocatorHandler(endTourButton, async () => {
      await endTourButton.click();
    });
  }

  async goto(path) {
    await this.page.goto(path);
  }
}
