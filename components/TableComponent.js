const SELECTORS = require('../constants/Selectors');

/**
 * TableComponent provides reusable table waiting, row filtering, and cell reading across ERP grids.
 */
class TableComponent {
  /**
   * @param {import('@playwright/test').Page} page
   * @param {import('@playwright/test').Locator} [tableLocator]
   */
  constructor(page, tableLocator = page.locator(SELECTORS.TABLE).first()) {
    this.page = page;
    this.table = tableLocator;
    this.rows = this.table.locator('tbody tr');
  }

  /**
   * Wait until table rows finish skeleton loading (action buttons or cells rendered).
   * @param {number} [timeout=45000]
   */
  async waitForLoaded(timeout = 45000) {
    await this.table.waitFor({ state: 'visible', timeout });
    const rowBtn = this.rows.locator('button').first();
    const hasBtn = await rowBtn.waitFor({ state: 'visible', timeout: 10000 }).then(() => true).catch(() => false);
    if (!hasBtn) {
      await this.rows.locator('td').first().waitFor({ state: 'visible', timeout });
    }
  }

  /**
   * Return the first row matching text or RegExp.
   * @param {string|RegExp} textOrRegex
   * @returns {import('@playwright/test').Locator}
   */
  getRowByText(textOrRegex) {
    return this.rows.filter({ hasText: textOrRegex }).first();
  }

  /**
   * Return row count for the current table.
   * @returns {Promise<number>}
   */
  async getRowCount() {
    return await this.rows.count();
  }
}

module.exports = { TableComponent };
