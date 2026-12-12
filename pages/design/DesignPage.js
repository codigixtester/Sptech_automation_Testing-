const { BasePage } = require('../BasePage');

/**
 * DesignPage represents the Design Dashboard.
 */
class DesignPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }
}

module.exports = { DesignPage };
