/**
 * BasePage provides shared navigation, assertion, and interaction helpers
 * inherited by all module page objects.
 */
class BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
    this.sidebar = page.locator('aside');
    this.logoutButtons = page.getByRole('button', { name: 'Logout' });
  }

  /**
   * Navigate to a relative or absolute URL.
   * @param {string} path
   */
  async goto(path = '/') {
    await this.page.goto(path);
  }

  /**
   * Click a module button in the left sidebar by its exact or partial label.
   * @param {string} moduleName
   */
  async navigateToModule(moduleName) {
    await this.sidebar.getByRole('button', { name: moduleName, exact: true }).click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Log out from the current session using the visible Logout button.
   */
  async logout() {
    await this.logoutButtons.first().click();
    await this.page.waitForURL(/\/$/);
  }

  /**
   * Get the current page URL.
   * @returns {string}
   */
  getCurrentUrl() {
    return this.page.url();
  }
}

module.exports = { BasePage };
