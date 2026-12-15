const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe.serial('SPTech ERP Smoke Suite', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/erp-smoke-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Login Module - login page, valid credentials & Design dashboard load', async () => {
    test.setTimeout(90000);

    await pages.loginPage.open();
    await expect(pages.loginPage.platformHeading).toBeVisible();
    await expect(pages.loginPage.signInSubmitButton).toBeVisible();

    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await expect(pages.designPage.sidebar).toBeVisible();
    await expect(page.getByText('Design Engineer').first()).toBeVisible();
  });

  test('2. Item Master Module - navigation, records, search by valid item code & open record', async () => {
    test.setTimeout(120000);

    await pages.itemsMasterPage.open();
    await expect(page).toHaveURL(/\/design\/item-master/);
    await expect(pages.itemsMasterPage.itemsMasterHeading).toBeVisible();
    await expect(pages.itemsMasterPage.addNewItemBtn).toBeVisible();

    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 });
    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible({ timeout: 30000 });
    const firstRowCode = (await firstRow.locator('td').nth(1).innerText()).split('\n')[0].trim();
    expect(firstRowCode.length).toBeGreaterThan(0);

    // Search by valid item code
    await pages.itemsMasterPage.searchItem(firstRowCode);
    await expect(pages.itemsMasterPage.getItemRowByDrawing(firstRowCode)).toBeVisible({ timeout: 15000 });

    // Open existing Item Master record in Edit modal and close without modifying
    await pages.itemsMasterPage.openEditModal(firstRowCode);
    await expect(pages.itemsMasterPage.itemCodeInput).toHaveValue(firstRowCode);
    const modalCancel = page.locator('form').getByRole('button', { name: 'Cancel' }).first();
    await modalCancel.click();
    await expect(pages.itemsMasterPage.editItemHeading).toBeHidden({ timeout: 10000 });
  });

  test('3. Design Master Module - navigation, drawing records, details & preview', async () => {
    test.setTimeout(120000);

    await pages.drawingMasterPage.open();
    await expect(page).toHaveURL(/\/design\/drawing-master/);
    await expect(pages.drawingMasterPage.drawingMasterHeading).toBeVisible();

    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible({ timeout: 30000 });

    const drawingNo = (await firstRow.locator('td').nth(2).innerText()).trim();
    expect(drawingNo.length).toBeGreaterThan(0);
    await expect(firstRow).toContainText(/Pending|Approved|Rejected/i);

    // Open and close Preview Drawing
    await pages.drawingMasterPage.previewDrawing(drawingNo);
    await expect(firstRow).toBeVisible();
  });

  test('4. BOM Module (Part Details) - navigation, BOM records displayed & open existing BOM details', async () => {
    test.setTimeout(120000);

    await pages.partDetailsPage.open();
    await expect(page).toHaveURL(/\/design\/bom-creation/);
    await expect(pages.partDetailsPage.partCreationHeading).toBeVisible();
    await expect(pages.partDetailsPage.partDetailsSearchInput).toBeVisible();

    const firstBomRow = page.locator('table tbody tr').first();
    await expect(firstBomRow).toBeVisible({ timeout: 30000 });

    // Expand / open first BOM row to verify details load, then close modal if opened
    const expandBtn = firstBomRow.locator('button').first();
    if (await expandBtn.isVisible().catch(() => false)) {
      await expandBtn.click();
      await page.waitForLoadState('networkidle');
    }
    await expect(pages.partDetailsPage.bomTable).toBeVisible();
    await page.goto('/design/dashboard', { waitUntil: 'domcontentloaded' });
  });

  test('5. Critical Sales Navigation & Session Logout Smoke', async () => {
    test.setTimeout(120000);

    // Logout from Design and login to Sales
    await pages.designPage.logout();
    await expect(pages.loginPage.signInSubmitButton).toBeVisible({ timeout: 15000 });

    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });

    await pages.salesPage.navigateToModule('Customer Drawings');
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);

    await pages.salesPage.navigateToModule('Sales Order');
    await expect(page).toHaveURL(/\/sales\/sales-order/);

    await pages.salesPage.logout();
    await expect(pages.loginPage.signInSubmitButton).toBeVisible({ timeout: 15000 });
  });
});
