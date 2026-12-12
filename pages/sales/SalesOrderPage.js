const { BasePage } = require('../BasePage');

/**
 * SalesOrderPage manages the Sales -> Sales Order (/sales/sales-order) flow.
 */
class SalesOrderPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.createNewOrderBtn = page.getByRole('button', { name: 'Create New Order' });
    this.selectPoInput = page.getByPlaceholder('Select PO...');
    this.saveSalesOrderBtn = page.getByRole('button', { name: 'Save Sales Order' }).first();
    this.ordersTable = page.locator('table');
  }

  async open() {
    await this.navigateToModule('Sales Order');
    await this.createNewOrderBtn.waitFor({ state: 'visible', timeout: 15000 });
  }

  /**
   * Create a Sales Order by selecting the latest Customer PO and saving.
   * @param {string} poNumber
   */
  async createSalesOrderFromPO(poNumber) {
    await this.createNewOrderBtn.click();
    await this.page.waitForURL(/\/sales\/sales-order\/new-sales/, { timeout: 15000 });
    await this.page.waitForLoadState('networkidle');

    await this.selectPoInput.click();
    await this.selectPoInput.fill(poNumber);
    await this.page.waitForTimeout(1500);

    const poOption = this.page.getByText(new RegExp(poNumber, 'i')).first();
    await poOption.waitFor({ state: 'visible', timeout: 15000 });
    await poOption.click();
    await this.page.waitForLoadState('networkidle');

    const warehouseSelect = this.page.getByRole('combobox', { name: 'Warehouse' });
    if (await warehouseSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
      await warehouseSelect.selectOption('Finished Goods');
    }

    const postPromise = this.page
      .waitForResponse(
        (res) => res.request().method() === 'POST' && res.status() >= 200 && res.status() < 400,
        { timeout: 30000 }
      )
      .catch(() => null);

    await this.saveSalesOrderBtn.click();
    await postPromise;
    await this.page.waitForLoadState('networkidle');

    if (this.page.url().includes('/new-sales')) {
      await this.navigateToModule('Sales Order');
    }
    await this.page.waitForURL(/\/sales\/sales-order\/?$/, { timeout: 30000 });
    await this.page.waitForLoadState('networkidle');
  }
}

module.exports = { SalesOrderPage };
