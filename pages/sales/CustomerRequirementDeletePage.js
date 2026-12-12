const { BasePage } = require('../BasePage');

/**
 * CustomerRequirementDeletePage manages deletion of Customer Requirement records
 * on the Sales -> Customer Drawings & Requirements page.
 */
class CustomerRequirementDeletePage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.pageHeading = page.getByRole('heading', { name: 'Customer Drawings & Requirements' });
    this.searchInput = page.getByPlaceholder('Search...');
    this.tableRows = page.locator('table tbody tr');
    this.confirmPopup = page.locator('.swal2-popup:not(.swal2-toast)');
    this.confirmDeleteBtn = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    this.cancelDeleteBtn = page.locator('.swal2-popup:not(.swal2-toast) .swal2-cancel');
    this.successToast = page.getByText('Project and associated drawings have been deleted.');
  }

  async open() {
    await this.navigateToModule('Customer Drawings');
    await this.pageHeading.waitFor({ state: 'visible', timeout: 30000 });
    await this.page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
  }

  /**
   * Search for a Customer Requirement record in the table.
   * @param {string} query
   */
  async searchRecord(query) {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(1500);
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Clear the search box and wait for the table to reload.
   */
  async clearSearch() {
    await this.searchInput.fill('');
    await this.page.waitForTimeout(1500);
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Return the table row matching a specific project identifier.
   * @param {string} identifier
   */
  getRecordRow(identifier) {
    return this.tableRows.filter({ hasText: identifier }).first();
  }

  /**
   * Click the "Delete Project & Drawings" action button on the matching row.
   * @param {string} identifier
   */
  async clickDeleteOnRow(identifier) {
    const row = this.getRecordRow(identifier);
    await row.waitFor({ state: 'visible', timeout: 30000 });
    const deleteBtn = row.locator('button[title="Delete Project & Drawings"]');
    await deleteBtn.waitFor({ state: 'visible', timeout: 10000 });
    await deleteBtn.click();
  }

  /**
   * Confirm deletion in the confirmation popup and wait for the DELETE API response.
   * @returns {Promise<number|null>}
   */
  async confirmDeletion() {
    const deleteResponsePromise = this.page
      .waitForResponse(
        (res) => res.request().method() === 'DELETE' && res.status() >= 200 && res.status() < 400,
        { timeout: 30000 }
      )
      .catch(() => null);

    const hasModal = await this.confirmPopup.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
    if (hasModal) {
      await this.confirmDeleteBtn.click();
    }
    const res = await deleteResponsePromise;
    await this.successToast.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    await this.page.waitForLoadState('networkidle');
    await this.page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    return res ? res.status() : null;
  }
}

module.exports = { CustomerRequirementDeletePage };
