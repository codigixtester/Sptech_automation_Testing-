const { BasePage } = require('../BasePage');

class ShipmentPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }
}

module.exports = { ShipmentPage };
