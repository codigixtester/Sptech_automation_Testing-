/**
 * TableUtils provides helper functions for extracting text and matching rows in ERP tables.
 */
class TableUtils {
  /**
   * Extract trimmed text from a specific column index in a table row.
   * @param {import('@playwright/test').Locator} rowLocator
   * @param {number} colIndex
   * @returns {Promise<string>}
   */
  static async getCellText(rowLocator, colIndex) {
    return (await rowLocator.locator('td').nth(colIndex).innerText()).trim();
  }

  /**
   * Check whether any row in a table contains the target text.
   * @param {import('@playwright/test').Page} page
   * @param {string|RegExp} textOrRegex
   * @returns {Promise<boolean>}
   */
  static async hasRowWithText(page, textOrRegex) {
    const count = await page.locator('table tbody tr').filter({ hasText: textOrRegex }).count();
    return count > 0;
  }
}

module.exports = { TableUtils };
