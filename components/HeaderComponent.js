/**
 * HeaderComponent encapsulates top-bar actions (role display, logout).
 */
class HeaderComponent {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
    this.logoutButtons = page.getByRole('button', { name: 'Logout' });
  }

  /**
   * Click Logout and wait until redirected back to the login root URL.
   */
  async logout() {
    await this.logoutButtons.first().click();
    await this.page.waitForURL(/\/$/, { timeout: 30000 });
  }
}

module.exports = { HeaderComponent };
