const { BasePage } = require('../BasePage');

class AccountsPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }
}

module.exports = { AccountsPage };
