/**
 * AuthHelper encapsulates Quick Demo Access role login and dashboard verification.
 */
class AuthHelper {
  /**
   * Log in using a Quick Demo Access role and wait for dashboard URL.
   * @param {import('../pages/PageFactory').PageFactory} pages
   * @param {string} roleButtonName
   * @param {RegExp} [expectedUrlPattern]
   */
  static async loginAsRole(pages, roleButtonName, expectedUrlPattern = /\/dashboard/) {
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(roleButtonName);
    await pages.page.waitForURL(expectedUrlPattern, { timeout: 30000 });
    await pages.page.waitForLoadState('networkidle');
  }
}

module.exports = { AuthHelper };
