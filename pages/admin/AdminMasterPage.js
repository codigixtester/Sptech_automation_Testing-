const { BasePage } = require('../BasePage');
const { ADMIN_MODULES } = require('../../utils/testData');

class AdminMasterPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }

  async open() {
    await this.navigateToModule(ADMIN_MODULES.ADMIN_MASTER);
  }
}

module.exports = { AdminMasterPage };
