const SELECTORS = require('../constants/Selectors');

/**
 * SidebarComponent encapsulates left-sidebar module navigation shared across ERP roles.
 */
class SidebarComponent {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
    this.root = page.locator(SELECTORS.SIDEBAR);
  }

  /**
   * Click a module button in the sidebar by its exact label and wait for network settle.
   * @param {string} moduleName
   */
  async openModule(moduleName) {
    const btn = this.root.getByRole('button', { name: moduleName, exact: true });
    await btn.waitFor({ state: 'visible', timeout: 15000 });
    await btn.click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Return all visible sidebar button labels.
   * @returns {Promise<string[]>}
   */
  async getModuleLabels() {
    const texts = await this.root.locator('button').allInnerTexts();
    return texts.map((t) => t.trim()).filter(Boolean);
  }
}

module.exports = { SidebarComponent };
