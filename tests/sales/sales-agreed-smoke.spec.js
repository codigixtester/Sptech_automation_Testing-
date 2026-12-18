const { test, expect } = require('../../fixtures/testFixture');
const { SALES_MODULES } = require('../../constants/TestConstants');

test.describe('Sales Agreed Smoke Suite (Non-Destructive)', () => {
  test('1. Login and verify Sales Dashboard & sidebar menu navigation', async ({
    authenticatedSalesPage,
    components,
    page,
  }) => {
    test.setTimeout(90000);
    await expect(page).toHaveURL(/\/sales\/dashboard/);
    await expect(page.getByText('Sales Manager').first()).toBeVisible();

    const menuLabels = await components.sidebar.getModuleLabels();
    expect(menuLabels).toEqual(
      expect.arrayContaining([
        SALES_MODULES.DASHBOARD,
        SALES_MODULES.CUSTOMER_DRAWINGS,
        SALES_MODULES.QUOTATIONS,
        SALES_MODULES.CUSTOMER_PO,
        SALES_MODULES.SALES_ORDER,
      ])
    );
  });

  test('2. Open Customer Drawings / Requirements and validate listing & Add form fields', async ({
    authenticatedSalesPage,
    page,
  }) => {
    test.setTimeout(90000);
    const cdPage = authenticatedSalesPage.customerDrawingsPage;
    const crPage = authenticatedSalesPage.page;

    await cdPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);
    await expect(page.locator('table')).toBeVisible({ timeout: 20000 });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    const rowCount = await page.locator('table tbody tr').count();
    expect(rowCount).toBeGreaterThan(0);

    // Verify Add Client Requirement form fields & mandatory save disabled state without creating records
    await cdPage.openAddClientRequirement();
    await expect(cdPage.manualEntryRadio).toBeVisible();
    await cdPage.selectManualEntry();
    await expect(cdPage.clientNameInput).toBeVisible();
    await expect(cdPage.addDrawingBtn).toBeVisible();
    await expect(cdPage.addRequirementsBtn).toBeDisabled();
  });

  test('3. Validate Sales Quotations listing, handed-off Assembly BOM & Quotation form details', async ({
    authenticatedSalesPage,
    page,
  }) => {
    test.setTimeout(120000);
    const sqPage = authenticatedSalesPage.salesQuotationsPage;

    await sqPage.open();
    await expect(page).toHaveURL(/\/sales\/client-quotations/);
    await expect(sqPage.quotationsTable).toBeVisible();
    await expect(sqPage.searchInput).toBeVisible();

    // Verify handed-off Assembly BOM record PRO-2026-0355 / DRW-ASM-E2E-5198 loads cleanly
    await sqPage.search('PRO-2026-0355');
    const bomRow = page.locator('table tbody tr').filter({ hasText: 'PRO-2026-0355' }).first();
    await expect(bomRow).toBeVisible({ timeout: 20000 });
    await expect(bomRow).toContainText('DRW-ASM-E2E-5198');
    await expect(bomRow).toContainText(/ASSY/i);

    // Expand row and verify Create Quotation form loads BOM & child components, then Cancel cleanly
    await bomRow.locator('td').first().locator('button').click();
    await expect(page.locator('body')).toContainText('E2E Assembly Frame', { timeout: 10000 });
    await expect(page.locator('body')).toContainText('DRW-P1-E2E-5198');
    await expect(page.locator('body')).toContainText('DRW-P2-E2E-5198');

    await page.getByRole('button', { name: 'Create Quotation' }).first().click();
    await expect(page).toHaveURL(/\/sales\/quotation-form/, { timeout: 20000 });
    await expect(page.locator('body')).toContainText('DRW-P1-E2E-5198', { timeout: 15000 });
    await expect(page.locator('body')).toContainText('DRW-P2-E2E-5198');

    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page).toHaveURL(/\/sales\/client-quotations/, { timeout: 15000 });
  });

  test('4. Validate Customer PO listing, New PO fields & Assembly BOM selection', async ({
    authenticatedSalesPage,
    page,
  }) => {
    test.setTimeout(90000);
    const poPage = authenticatedSalesPage.customerPOPage;

    await poPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-po/);
    await expect(page.locator('table')).toBeVisible({ timeout: 20000 });

    await poPage.newPoBtn.click();
    await expect(page).toHaveURL(/\/sales\/customer-po\/new-po/, { timeout: 15000 });
    await page.waitForLoadState('networkidle');
    await expect(poPage.customerSearchInput).toBeVisible();
    await expect(poPage.poNumberInput).toBeVisible();
    await expect(poPage.drawingSearchInput).toBeVisible();
    await expect(poPage.confirmCreatePoBtn).toBeVisible();

    // Verify Assembly BOM appears in drawing dropdown and populates item details without saving
    const modal = page
      .locator('div:has(h2:text-is("New Customer Purchase Order")):has(button:text-is("Confirm & Create PO"))')
      .last();
    await poPage.drawingSearchInput.click();
    await poPage.drawingSearchInput.fill('DRW-ASM-E2E-5198');
    const drawingOption = page.getByText(/DRW-ASM-E2E-5198 - E2E Assembly Frame/i).first();
    await expect(drawingOption).toBeVisible({ timeout: 15000 });
    await drawingOption.click();
    await expect(poPage.itemDescriptionInput).toHaveValue(/E2E Assembly Frame/i, { timeout: 10000 });
  });

  test('5. Validate Sales Order listing, New Order navigation & zero runtime errors', async ({
    authenticatedSalesPage,
    components,
    page,
  }) => {
    test.setTimeout(90000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const soPage = authenticatedSalesPage.salesOrderPage;
    await soPage.open();
    await expect(page).toHaveURL(/\/sales\/sales-order/);
    await expect(soPage.ordersTable).toBeVisible({ timeout: 20000 });
    await expect(soPage.createNewOrderBtn).toBeVisible();

    await soPage.createNewOrderBtn.click();
    await expect(page).toHaveURL(/\/sales\/sales-order\/new-sales/, { timeout: 15000 });
    await expect(soPage.selectPoInput).toBeVisible();
    await expect(soPage.saveSalesOrderBtn).toBeVisible();

    // Navigate back to Sales Quotations via sidebar to verify cross-stage navigation
    await components.sidebar.openModule(SALES_MODULES.QUOTATIONS);
    await expect(page).toHaveURL(/\/sales\/client-quotations/);

    expect(pageErrors, `Unexpected runtime errors: ${pageErrors.join('; ')}`).toEqual([]);
  });
});
