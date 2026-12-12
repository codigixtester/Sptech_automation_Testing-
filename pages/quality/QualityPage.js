const { BasePage } = require('../BasePage');

class QualityPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }
}

module.exports = { QualityPage };
