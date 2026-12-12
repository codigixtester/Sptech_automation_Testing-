const { BasePage } = require('../BasePage');
const { ADMIN_MODULES } = require('../../utils/testData');

class ActiveClientsPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }

  async open() {
    await this.navigateToModule(ADMIN_MODULES.ACTIVE_CLIENTS);
  }
}

module.exports = { ActiveClientsPage };
