const { BasePage } = require('../BasePage');

/**
 * PurchasePage manages the Procurement (/procurement/*) module navigation,
 * RFQs, Purchase Orders, Goods Receipt, Purchase Returns, Suppliers, and Reports.
 */
class PurchasePage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);

    // Dashboard
    this.dashboardHeading = page.getByRole('heading', { name: 'Purchase Hub' });

    // Purchase RFQs (/procurement/quotations)
    this.rfqHeading = page.getByRole('heading', { name: 'Supplier PO' });
    this.requestQuoteBtn = page.getByRole('button', { name: 'Request Quote' });
    this.sentRequestsTab = page.getByRole('button', { name: 'Sent Requests (RFQ)' });
    this.receivedQuotesTab = page.getByRole('button', { name: 'Received Quotes' });
    this.createAndSendRfqBtn = page.getByRole('button', { name: 'Create & Send RFQ' });
    this.saveRfqDraftBtn = page.getByRole('button', { name: 'Save as Draft' });

    // Purchase Orders (/procurement/purchase-orders)
    this.poHeading = page.getByRole('heading', { name: 'Purchase Orders' });
    this.createOrderBtn = page.getByRole('button', { name: 'Create Order' });
    this.createPurchaseOrderBtn = page.getByRole('button', { name: 'Create Purchase Order' });
    this.poSupplierInput = page.getByPlaceholder('Select Supplier...');
    this.poDrawingInput = page.getByPlaceholder('Search & Select Drawing...');

    // Goods Receipt & Returns & Reports
    this.grnHeading = page.getByRole('heading', { name: 'Purchase Receipts' });
    this.returnsHeading = page.getByRole('heading', { name: 'Purchase Returns' });
    this.reportHeading = page.getByRole('heading', { name: 'Procurement Report' });

    // Suppliers (/procurement/suppliers)
    this.suppliersHeading = page.getByRole('heading', { name: 'Suppliers' });
    this.addSupplierBtn = page.getByRole('button', { name: 'Add Supplier' });
    this.supplierSearchInput = page.getByPlaceholder('Search by name, ID, or GSTIN...');
    this.supplierNameInput = page.getByPlaceholder('Enter supplier name');
    this.supplierGstinInput = page.getByPlaceholder('GSTIN Number');
    this.supplierGroupInput = page.getByPlaceholder('Group Name');
    this.supplierLeadTimeInput = page.getByPlaceholder('e.g. 7 days');
    this.supplierEmailInput = page.getByPlaceholder('email@example.com');
    this.supplierPhoneInput = page.getByPlaceholder('Phone Number');
    this.supplierAddressInput = page.getByPlaceholder('Full Address');

    // Shared
    this.table = page.locator('table');
    this.cancelBtn = page.getByRole('button', { name: 'Cancel' }).last();
  }

  async openRFQs() {
    await this.navigateToModule('Purchase RFQs');
    await this.rfqHeading.waitFor({ state: 'visible', timeout: 20000 });
  }

  async openPurchaseOrders() {
    await this.navigateToModule('Purchase Orders');
    await this.poHeading.waitFor({ state: 'visible', timeout: 20000 });
  }

  async openGoodsReceipt() {
    await this.navigateToModule('Goods Receipt (PO)');
    await this.grnHeading.waitFor({ state: 'visible', timeout: 20000 });
  }

  async openPurchaseReturns() {
    await this.navigateToModule('Purchase Returns');
    await this.returnsHeading.waitFor({ state: 'visible', timeout: 20000 });
  }

  async openSuppliers() {
    await this.navigateToModule('Suppliers');
    await this.suppliersHeading.waitFor({ state: 'visible', timeout: 20000 });
    await this.page.locator('table tbody tr td').first().waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
  }

  async openPurchaseReport() {
    await this.navigateToModule('Purchase Report');
    await this.reportHeading.waitFor({ state: 'visible', timeout: 20000 });
  }

  /**
   * Create a new supplier via Suppliers -> Add Supplier modal.
   * @param {object} supplier
   */
  async createSupplier({ name, gstin, group, leadTime, email, phone, address }) {
    await this.addSupplierBtn.click();
    await this.supplierNameInput.waitFor({ state: 'visible', timeout: 10000 });

    await this.supplierNameInput.fill(name);
    if (gstin) await this.supplierGstinInput.fill(gstin);
    if (group) await this.supplierGroupInput.fill(group);
    if (leadTime) await this.supplierLeadTimeInput.fill(leadTime);
    if (email) await this.supplierEmailInput.fill(email);
    if (phone) await this.supplierPhoneInput.fill(phone);
    if (address) await this.supplierAddressInput.fill(address);

    const postPromise = this.page
      .waitForResponse(
        (res) => res.request().method() === 'POST' && res.status() >= 200 && res.status() < 400,
        { timeout: 20000 }
      )
      .catch(() => null);

    await this.page.locator('form button:has-text("Add Supplier"), div.fixed button:has-text("Add Supplier")').last().click();
    const res = await postPromise;
    await this.page.waitForLoadState('networkidle');
    return res;
  }
}

module.exports = { PurchasePage };
