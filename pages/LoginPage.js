const { BasePage } = require('./BasePage');

/**
 * LoginPage handles Quick Demo Access role-based login.
 */
class LoginPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.platformHeading = page.getByRole('heading', { name: 'SPTECHPIONEER' });
    this.signInSubmitButton = page.getByRole('button', { name: 'Sign In to ERP System' });
  }

  async open() {
    await this.goto('/');
  }

  /**
   * Click a Quick Demo Access role button to log in directly to that department.
   * @param {string} roleButtonName - e.g. 'Admin Full Access', 'Sales Sales Module'
   */
  async loginWithDemoRole(roleButtonName) {
    await this.page.getByRole('button', { name: roleButtonName }).click();
  }
}

module.exports = { LoginPage };
