const { test, expect } = require('../../fixtures/testFixture');
const { PageFactory } = require('../../pages/PageFactory');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');
const { TestDataUtils } = require('../../utils/TestDataUtils');

test.describe.serial('Procurement Functional & Negative: Suppliers, RFQs & Purchase Orders', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const procurementData = TestDataUtils.loadJson('procurementData.json');
  const uniqueSuffix = TestDataUtils.uniqueSuffix();
  const testSupplierName = `QA TEST VENDOR ${uniqueSuffix}`;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);
    await AuthHelper.loginAsRole(pages, ROLES.PURCHASE, /\/procurement\/dashboard/);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/proc-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Vendor Management - mandatory field validation, create, search, edit & delete test supplier', async () => {
    test.setTimeout(120000);
    const purchase = pages.purchasePage;

    await purchase.openSuppliers();

    // Negative: submit empty Add Supplier form -> modal remains open
    await purchase.addSupplierBtn.click();
    await expect(purchase.supplierNameInput).toBeVisible({ timeout: 10000 });
    await page.locator('form button:has-text("Add Supplier"), div.fixed button:has-text("Add Supplier")').last().click();
    await expect(purchase.supplierNameInput).toBeVisible();
    await purchase.cancelBtn.click();
    await expect(purchase.supplierNameInput).toBeHidden({ timeout: 10000 });

    // Create dedicated test supplier
    const createRes = await purchase.createSupplier({
      name: testSupplierName,
      ...procurementData.supplierTemplate,
    });
    expect(createRes?.ok(), 'Create Supplier API should return 2xx').toBe(true);

    // Search and verify active supplier row
    await purchase.supplierSearchInput.fill(testSupplierName);
    await page.waitForLoadState('networkidle');
    const supplierRow = page.locator('table tbody tr').filter({ hasText: testSupplierName }).first();
    await expect(supplierRow).toBeVisible({ timeout: 15000 });
    await expect(supplierRow).toContainText(procurementData.supplierTemplate.gstin);

    // Edit supplier lead time
    await supplierRow.getByRole('button', { name: 'Edit' }).click();
    await expect(purchase.supplierNameInput).toHaveValue(testSupplierName, { timeout: 10000 });
    await purchase.supplierLeadTimeInput.fill('10 days');
    const updateBtn = page.locator('form button[type="submit"], div.fixed button:has-text("Update"), div.fixed button:has-text("Save")').last();
    await updateBtn.click();
    await page.waitForLoadState('networkidle');

    // Clean up test supplier via Delete
    await purchase.supplierSearchInput.fill(testSupplierName);
    await page.waitForLoadState('networkidle');
    const rowToDelete = page.locator('table tbody tr').filter({ hasText: testSupplierName }).first();
    await expect(rowToDelete).toBeVisible({ timeout: 15000 });
    await rowToDelete.getByRole('button', { name: 'Delete' }).click();

    const swalConfirm = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    if (await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) {
      await swalConfirm.click();
    }
    await page.waitForLoadState('networkidle');
  });

  test('2. RFQ Negative & Tab Validation - prevent empty RFQ submission & verify RFQ tabs', async () => {
    test.setTimeout(90000);
    const purchase = pages.purchasePage;

    await purchase.openRFQs();
    await purchase.sentRequestsTab.click();
    await page.waitForLoadState('networkidle');
    await purchase.receivedQuotesTab.click();
    await page.waitForLoadState('networkidle');
    await purchase.sentRequestsTab.click();
    await page.waitForLoadState('networkidle');

    await purchase.requestQuoteBtn.click();
    await expect(page).toHaveURL(/\/procurement\/quotations\/request/, { timeout: 15000 });

    // Attempt empty Create & Send RFQ -> remains on /quotations/request
    await purchase.createAndSendRfqBtn.click();
    await expect(page).toHaveURL(/\/procurement\/quotations\/request/);

    await purchase.cancelBtn.click();
    await expect(page).toHaveURL(/\/procurement\/quotations\/?$/);
  });

  test('3. Purchase Order Negative & Drawing/Supplier Lookup Validation', async () => {
    test.setTimeout(90000);
    const purchase = pages.purchasePage;

    await purchase.openPurchaseOrders();
    await purchase.createOrderBtn.click();
    await expect(page).toHaveURL(/\/procurement\/purchase-orders\/manual-add/, { timeout: 15000 });

    // Attempt empty Create Purchase Order -> remains on /manual-add
    await purchase.createPurchaseOrderBtn.click();
    await expect(page).toHaveURL(/\/procurement\/purchase-orders\/manual-add/);

    // Verify Auto-fill PO Number button & Supplier dropdown lookup
    await page.locator('button:has-text("Auto-fill")').click();
    const poNumInput = page.getByPlaceholder('Auto-generated if left blank');
    await expect(poNumInput).not.toHaveValue('', { timeout: 5000 });

    await purchase.poSupplierInput.click();
    await expect(page.locator('div.fixed, ul, [role="listbox"]').getByText(/ENTERPRISES|INDIA|INDUSTRIES|TRADERS|TECH/i).first()).toBeVisible({
      timeout: 15000,
    });

    // Verify Drawing lookup handles ineligible/non-matching drawing cleanly
    await purchase.poDrawingInput.click();
    await purchase.poDrawingInput.fill(procurementData.poDefaults.drawingQuery);
    await expect(page.getByText('No results found').first()).toBeVisible({ timeout: 10000 });

    await purchase.cancelBtn.click();
    await expect(page).toHaveURL(/\/procurement\/purchase-orders\/?$/);
  });
});
