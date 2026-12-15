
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

    // Add New Item modal locators
    this.addNewItemHeading = page.getByRole('heading', { name: 'Add New Item' });
    this.itemCodeInput = page.getByPlaceholder('Select Item Group to generate code');
    this.itemNameInput = page.getByPlaceholder('Enter or select item name');
    this.itemGroupSelect = page.locator('form select').nth(0);
    this.uomSelect = page.locator('form select').nth(1);
    this.valuationRateInput = page.locator('form input[type="number"]').first();
    this.hsnCodeInput = page.getByPlaceholder('Enter HSN Code');
    this.saveItemBtn = page.getByRole('button', { name: 'Save Item' });
    this.updateItemBtn = page.getByRole('button', { name: 'Update Item' });
    this.editItemHeading = page.getByRole('heading', { name: 'Edit Item' });
    this.clearFiltersBtn = page.getByRole('button', { name: 'Clear All' });
    this.clearFormBtn = page.getByRole('button', { name: 'Clear Form' });
    this.cancelBtn = page.getByRole('button', { name: 'Cancel' }).last();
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

  /**
   * Open the Add New Item modal.
   */
  async openAddNewItemModal() {
    await this.addNewItemBtn.click();
    await this.addNewItemHeading.waitFor({ state: 'visible', timeout: 15000 });
  }

  /**
   * Return the native HTML5 validationMessage for an input or select element.
   * @param {import('@playwright/test').Locator} locator
   * @returns {Promise<string>}
   */
  async getValidationMessage(locator) {
    return await locator.evaluate((el) => el.validationMessage || '');
  }

  /**
   * Fill the Add New Item modal fields.
   * @param {object} data
   */
  async fillItemForm({ itemGroup, itemCode, itemName, uom, valuationRate, hsnCode }) {
    if (itemGroup !== undefined) {
      await this.itemGroupSelect.selectOption(itemGroup);
      await this.page.waitForTimeout(500);
    }
    if (itemCode !== undefined) await this.itemCodeInput.fill(itemCode);
    if (itemName !== undefined) await this.itemNameInput.fill(itemName);
    if (uom !== undefined) await this.uomSelect.selectOption(uom);
    if (valuationRate !== undefined) await this.valuationRateInput.fill(String(valuationRate));
    if (hsnCode !== undefined) await this.hsnCodeInput.fill(hsnCode);
  }

  /**
   * Open the Edit Item modal for the row matching the given identifier.
   * @param {string|RegExp} identifier
   */
  async openEditModal(identifier) {
    const row = this.page.locator('table tbody tr').filter({ hasText: identifier }).first();
    await row.waitFor({ state: 'visible', timeout: 20000 });
    await row.locator('button[title="Edit"]').click();
    await this.editItemHeading.waitFor({ state: 'visible', timeout: 15000 });
  }

  /**
   * Click a category filter tab on Items Master (e.g. 'All Items', 'Parts', 'Raw Materials').
   * @param {string} categoryLabel
   */
  async filterByGroup(categoryLabel) {
    await this.page.getByRole('button', { name: new RegExp(`^${categoryLabel}`, 'i') }).first().click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Clear the Items Master search input.
   */
  async clearSearch() {
    await this.searchInput.fill('');
    await this.page.waitForLoadState('networkidle');
  }
}

module.exports = { ItemsMasterPage };
