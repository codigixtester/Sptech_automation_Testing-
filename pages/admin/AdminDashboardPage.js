const { BasePage } = require('../BasePage');
const { ADMIN_MODULES } = require('../../utils/testData');

class AdminDashboardPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.greetingHeading = page.locator('h1');
    this.pendingQuoteApprovalsBtn = page.getByRole('button', { name: /Pending Quote Approvals/i });
    this.pendingPoApprovalsBtn = page.getByRole('button', { name: /Pending PO Approvals/i });
    this.pendingCompanyChangesBtn = page.getByRole('button', { name: /Pending Company Changes/i });
    this.ecosystemHealthHeading = page.getByRole('heading', { name: 'Ecosystem Health' });
    this.departmentalStatusHeading = page.getByRole('heading', { name: 'Departmental Operational Status' });
    this.quickActionsHeading = page.getByRole('heading', { name: 'Quick Actions' });
    this.criticalAlertsHeading = page.getByRole('heading', { name: /Critical Alerts/i });
    this.recentActivitiesHeading = page.getByRole('heading', { name: 'Recent Activities' });
  }

  async open() {
    await this.navigateToModule(ADMIN_MODULES.DASHBOARD);
  }
}

module.exports = { AdminDashboardPage };
