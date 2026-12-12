const { BasePage } = require('../BasePage');

/**
 * SalesQuotationsPage manages the Sales -> Sales Quotations (/sales/client-quotations) flow.
 */
class SalesQuotationsPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.quotationsTable = page.locator('table');
    this.searchInput = page.getByPlaceholder('Search...');
  }

  async open() {
    await this.navigateToModule('Sales Quotations');
    await this.quotationsTable.waitFor({ state: 'visible', timeout: 15000 });
    await this.page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 30000 });
  }

  /**
   * Search quotations table by project or drawing number.
   * @param {string} query
   */
  async search(query) {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(2000);
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Expand row (+ icon), click Create Quotation, submit Quotation V1, and approve it.
   * @param {string} query - Project name or drawing number
   */
  async createAndApproveQuotation(query) {
    await this.search(query);
    const targetRow = this.page.locator('table tbody tr').filter({ hasText: query }).first();
    await targetRow.waitFor({ state: 'visible', timeout: 15000 });

    // Click the + expand icon in the first cell
    await targetRow.locator('td').first().locator('button').click();

    const rowCreateBtn = this.page.getByRole('button', { name: 'Create Quotation' }).first();
    await rowCreateBtn.waitFor({ state: 'visible', timeout: 10000 });
    await rowCreateBtn.click();

    await this.page.waitForURL(/\/sales\/quotation-form/, { timeout: 20000 });
    await this.page.waitForLoadState('networkidle');

    const submitQuotationBtn = this.page.getByRole('button', { name: 'Create Quotation' });
    await submitQuotationBtn.waitFor({ state: 'visible', timeout: 15000 });
    await submitQuotationBtn.click();

    const approveV1Btn = this.page.getByRole('button', { name: 'Approve V1' });
    await approveV1Btn.waitFor({ state: 'visible', timeout: 20000 });
    await approveV1Btn.click();

    const yesApproveBtn = this.page.getByRole('button', { name: 'Yes, Approve' });
    await yesApproveBtn.waitFor({ state: 'visible', timeout: 10000 });
    await yesApproveBtn.click();
    await this.page.waitForLoadState('networkidle');
  }
}

module.exports = { SalesQuotationsPage };
