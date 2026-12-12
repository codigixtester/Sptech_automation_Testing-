const { BasePage } = require('../BasePage');

/**
 * CustomerPOPage manages the Sales -> Customer PO (/sales/customer-po) flow.
 */
class CustomerPOPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.newPoBtn = page.getByRole('button', { name: 'New Purchase Order' });
    this.customerSearchInput = page.getByPlaceholder('Search & Select Customer...');
    this.poNumberInput = page.getByPlaceholder('Enter Customer PO Number...');
    this.drawingSearchInput = page.getByPlaceholder('Search Drawing No...');
    this.itemDescriptionInput = page.getByPlaceholder('Item description...');
    this.confirmCreatePoBtn = page.getByRole('button', { name: 'Confirm & Create PO' });
  }

  async open() {
    await this.navigateToModule('Customer PO');
    await this.newPoBtn.waitFor({ state: 'visible', timeout: 15000 });
  }

  /**
   * Create a new Customer Purchase Order for an approved assembly drawing with a PDF attachment.
   * @param {object} poData
   */
  async createCustomerPO({ clientName, poNumber, drawingNo, pdfPath }) {
    await this.newPoBtn.click();
    await this.page.waitForURL(/\/sales\/customer-po\/new-po/, { timeout: 15000 });
    await this.page.waitForLoadState('networkidle');

    // Select customer company inside the New Customer Purchase Order modal
    const modal = this.page
      .locator('div:has(h2:text-is("New Customer Purchase Order")):has(button:text-is("Confirm & Create PO"))')
      .last();
    await this.customerSearchInput.click();
    await this.customerSearchInput.fill(clientName);
    await this.page.waitForTimeout(1000);
    await modal.getByText(new RegExp(clientName, 'i')).last().click();

    // Enter Customer Purchase Order Number
    await this.poNumberInput.fill(poNumber);

    // Search and select assembly drawing
    await this.drawingSearchInput.click();
    await this.drawingSearchInput.fill(drawingNo);
    await this.page.waitForTimeout(2000);
    const drawingOption = this.page.getByText(new RegExp(drawingNo)).first();
    await drawingOption.waitFor({ state: 'visible', timeout: 15000 });
    await drawingOption.click();

    // Verify assembly details populated; fill defaults if any required line item fields are blank
    await this.itemDescriptionInput.waitFor({ state: 'visible' });
    const descVal = await this.itemDescriptionInput.inputValue();
    if (!descVal) {
      await this.itemDescriptionInput.fill('E2E Assembly Frame');
    }

    const lineRow = modal.locator('table tbody tr').first();
    const qtyInput = lineRow.locator('input[type="number"]').first();
    if (!(await qtyInput.inputValue())) {
      await qtyInput.fill('1');
    }

    const rateInput = lineRow.locator('input[type="number"]').nth(1);
    if (!(await rateInput.inputValue())) {
      await rateInput.fill('1000');
    }

    // Attach PDF document
    await modal.locator('input[type="file"][accept=".pdf,.png,.jpg,.jpeg"]').setInputFiles(pdfPath);
    await this.page.waitForTimeout(500);

    // Submit Confirm & Create PO
    await this.confirmCreatePoBtn.click();
    await this.page.waitForURL(/\/sales\/customer-po\/?$/, { timeout: 30000 });
    await this.page.waitForLoadState('networkidle');
  }
}

module.exports = { CustomerPOPage };
