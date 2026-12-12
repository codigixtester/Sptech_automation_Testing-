const { BasePage } = require('../BasePage');

class PurchasePage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }
}

module.exports = { PurchasePage };
