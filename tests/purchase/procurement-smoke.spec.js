const { test, expect } = require('../../fixtures/testFixture');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');

test.describe('Procurement Smoke Suite (Non-Destructive)', () => {
  test('1. Login as Purchase role & verify Purchase Hub dashboard and sidebar', async ({
    pages,
    components,
    page,
  }) => {
    test.setTimeout(90000);
    await AuthHelper.loginAsRole(pages, ROLES.PURCHASE, /\/procurement\/dashboard/);
    await expect(pages.purchasePage.dashboardHeading).toBeVisible({ timeout: 20000 });

    const menuLabels = await components.sidebar.getModuleLabels();
    expect(menuLabels).toEqual(
      expect.arrayContaining([
        'Dashboard',
        'Purchase RFQs',
        'Purchase Orders',
        'Goods Receipt (PO)',
        'Purchase Returns',
        'Suppliers',
        'Purchase Report',
      ])
    );
  });

  test('2. Navigate across Purchase RFQs, Purchase Orders, GRN, Returns, Suppliers & Report', async ({
    pages,
    page,
  }) => {
    test.setTimeout(120000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await AuthHelper.loginAsRole(pages, ROLES.PURCHASE, /\/procurement\/dashboard/);
    const purchase = pages.purchasePage;

    await purchase.openRFQs();
    await expect(page).toHaveURL(/\/procurement\/quotations/);
    await expect(purchase.requestQuoteBtn).toBeVisible();

    await purchase.openPurchaseOrders();
    await expect(page).toHaveURL(/\/procurement\/purchase-orders/);
    await expect(purchase.createOrderBtn).toBeVisible();

    await purchase.openGoodsReceipt();
    await expect(page).toHaveURL(/\/procurement\/po-receipts/);
    await expect(purchase.grnHeading).toBeVisible();

    await purchase.openPurchaseReturns();
    await expect(page).toHaveURL(/\/procurement\/purchase-returns/);
    await expect(purchase.returnsHeading).toBeVisible();

    await purchase.openSuppliers();
    await expect(page).toHaveURL(/\/procurement\/suppliers/);
    await expect(purchase.addSupplierBtn).toBeVisible();

    await purchase.openPurchaseReport();
    await expect(page).toHaveURL(/\/procurement\/procurement-report/);
    await expect(purchase.reportHeading).toBeVisible();

    expect(pageErrors, `Unexpected runtime errors: ${pageErrors.join('; ')}`).toEqual([]);
  });

  test('3. Validate Request Quote & Create Order modals open and close cleanly', async ({
    pages,
    page,
  }) => {
    test.setTimeout(90000);
    await AuthHelper.loginAsRole(pages, ROLES.PURCHASE, /\/procurement\/dashboard/);
    const purchase = pages.purchasePage;

    await purchase.openRFQs();
    await purchase.requestQuoteBtn.click();
    await expect(page).toHaveURL(/\/procurement\/quotations\/request/, { timeout: 15000 });
    await expect(purchase.createAndSendRfqBtn).toBeVisible();
    await expect(purchase.saveRfqDraftBtn).toBeVisible();
    await purchase.cancelBtn.click();
    await expect(page).toHaveURL(/\/procurement\/quotations\/?$/, { timeout: 15000 });

    await purchase.openPurchaseOrders();
    await purchase.createOrderBtn.click();
    await expect(page).toHaveURL(/\/procurement\/purchase-orders\/manual-add/, { timeout: 15000 });
    await expect(purchase.createPurchaseOrderBtn).toBeVisible();
    await expect(purchase.poSupplierInput).toBeVisible();
    await expect(purchase.poDrawingInput).toBeVisible();
    await purchase.cancelBtn.click();
    await expect(page).toHaveURL(/\/procurement\/purchase-orders\/?$/, { timeout: 15000 });
  });
});
