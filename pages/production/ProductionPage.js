const { BasePage } = require('../BasePage');

class ProductionPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }
}

module.exports = { ProductionPage };
