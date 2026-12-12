const { BasePage } = require('../BasePage');
const { ADMIN_MODULES } = require('../../utils/testData');

class MachineAnalysisPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
  }

  async open() {
    await this.navigateToModule(ADMIN_MODULES.MACHINE_ANALYSIS);
  }
}

module.exports = { MachineAnalysisPage };
