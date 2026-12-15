/**
 * DropdownUtils provides stateless helpers for reading and selecting <select> options.
 */
class DropdownUtils {
  /**
   * Return all trimmed option labels for a <select> locator.
   * @param {import('@playwright/test').Locator} selectLocator
   * @returns {Promise<string[]>}
   */
  static async getOptionLabels(selectLocator) {
    const labels = await selectLocator.locator('option').allInnerTexts();
    return labels.map((l) => l.trim());
  }
}

module.exports = { DropdownUtils };
