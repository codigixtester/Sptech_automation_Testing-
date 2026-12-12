const { BasePage } = require('../BasePage');

/**
 * ItemsMasterPage manages the Design -> Items Master page.
 */
class ItemsMasterPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.itemsMasterHeading = page.getByRole('heading', { name: 'Items Master' });
    this.addNewItemBtn = page.getByRole('button', { name: 'Add New Item' });
    this.searchInput = page.getByPlaceholder(/Search/i).first();
    this.itemsTable = page.locator('table');
  }

  async open() {
    await this.navigateToModule('Items Master');
    await this.itemsTable.waitFor({ state: 'visible', timeout: 15000 });
  }

  /**
   * Search for an item or drawing reference in Items Master.
   * @param {string} query
   */
  async searchItem(query) {
    await this.searchInput.fill(query);
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Return the Items Master row referencing a given drawing number.
   * @param {string} drawingNo
   */
  getItemRowByDrawing(drawingNo) {
    return this.page.locator('table tbody tr').filter({ hasText: drawingNo }).first();
  }
}

module.exports = { ItemsMasterPage };
