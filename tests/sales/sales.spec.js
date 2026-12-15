const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA } = require('../../utils/testData');

test.describe.serial('Sales Module', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;
  const pageErrors = [];

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(err.message));
    pages = new PageFactory(page);

    // Single browser login to Sales department via Quick Demo Access
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/);
    await page.waitForLoadState('networkidle');
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('should login to Sales and save Customer Drawing Manual Entry (1 Assembly + 2 Drawings)', async () => {
    test.setTimeout(120000);

    // 1. Open Customer Drawings -> Client Requirement -> Manual Entry
    await pages.customerDrawingsPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    // 2. Fill all client details
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);

    // 3. Add 2 extra rows (total 3 rows: 1 Assembly + 2 Part drawings) with dummy PDF
    await pages.customerDrawingsPage.addDrawingBtn.click();
    await pages.customerDrawingsPage.addDrawingBtn.click();

    await pages.customerDrawingsPage.fillDrawingRow(0, SALES_DRAWINGS_DATA.part1);
    await pages.customerDrawingsPage.fillDrawingRow(1, SALES_DRAWINGS_DATA.part2);
    await pages.customerDrawingsPage.fillDrawingRow(2, SALES_DRAWINGS_DATA.assembly);

    // 4. Submit Add Requirements and verify the new project is saved in the repository table
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    const savedProjectName = await pages.customerDrawingsPage.submitRequirements();

    if (savedProjectName) {
      await pages.customerDrawingsPage.search(savedProjectName);
    }

    const createdRow = page
      .locator('table tbody tr')
      .filter({ hasText: new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
      .filter({ hasText: '3 Drawings' })
      .filter({ hasText: 'Created' })
      .first();
    await expect(createdRow).toBeVisible({ timeout: 15000 });
  });

  test('should validate customer selection, mandatory fields, save, and status persistence on Customer Requirement', async () => {
    test.setTimeout(120000);

    // 1. Open Customer Drawings -> Client Requirement -> Manual Entry
    await pages.customerDrawingsPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    // B. Mandatory Field Validation: Add Requirements button must be disabled when mandatory fields are empty
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();

    // A. Customer Selection: Type client name, select customer, and verify selected customer details
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await expect(pages.customerDrawingsPage.clientNameInput).toHaveValue(new RegExp(CLIENT_TEST_DATA.clientName, 'i'));
    await expect(pages.customerDrawingsPage.customerTypeInput).toHaveValue(CLIENT_TEST_DATA.customerType);
    await expect(pages.customerDrawingsPage.cityInput).toHaveValue(CLIENT_TEST_DATA.city);
    await expect(pages.customerDrawingsPage.stateInput).toHaveValue(CLIENT_TEST_DATA.state);

    // Fill 1 drawing row with valid data
    const uniquePart = {
      ...SALES_DRAWINGS_DATA.part1,
      number: `DRW-VAL-${Date.now().toString().slice(-4)}`,
    };
    await pages.customerDrawingsPage.fillDrawingRow(0, uniquePart);

    // C. Save Functionality: Submit and verify saved record
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    const savedProjectName = await pages.customerDrawingsPage.submitRequirements();

    if (savedProjectName) {
      await pages.customerDrawingsPage.search(savedProjectName);
    }

    // F. Status Verification & Persistence: Verify 'Created' status, reload page, and verify persistence
    const savedRow = page
      .locator('table tbody tr')
      .filter({ hasText: savedProjectName ? savedProjectName : 'Created' })
      .filter({ hasText: 'Created' })
      .first();
    await expect(savedRow).toBeVisible({ timeout: 15000 });

    await page.reload({ waitUntil: 'networkidle' });
    if (savedProjectName) {
      await pages.customerDrawingsPage.search(savedProjectName);
    }
    await expect(savedRow).toBeVisible({ timeout: 15000 });
  });

  test('should validate Sales login, dashboard UI, menu visibility, module navigation, refresh, and logout', async () => {
    // 1-3. Verify Sales dashboard access & loading
    await pages.salesPage.navigateToModule('Dashboard');
    await expect(page).toHaveURL(/\/sales\/dashboard/);
    await page.waitForLoadState('networkidle');

    // 4. Dashboard UI verification
    await expect(page.getByText('Sales Manager').first()).toBeVisible();

    // 5. Sales menu visibility
    const salesMenus = [
      'Dashboard',
      'Customer Master',
      'Customer Drawings',
      'Sales Quotations',
      'Customer PO',
      'Sales Order',
      'Sales Invoice',
      'Part Tracking',
      'Sales Report',
    ];
    for (const menu of salesMenus) {
      await expect(page.getByRole('complementary').getByRole('button', { name: menu })).toBeVisible();
    }

    // 6-7. Navigation access to existing Sales modules without page errors
    await pages.salesPage.navigateToModule('Customer Drawings');
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);

    await pages.salesPage.navigateToModule('Sales Quotations');
    await expect(page).toHaveURL(/\/sales\/client-quotations/);

    await pages.salesPage.navigateToModule('Customer PO');
    await expect(page).toHaveURL(/\/sales\/customer-po/);

    await pages.salesPage.navigateToModule('Sales Order');
    await expect(page).toHaveURL(/\/sales\/sales-order/);

    // 8-9. Browser refresh & session handling
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/sales\/sales-order/);
    await expect(page.getByRole('button', { name: 'Sales Order' })).toBeVisible();

    // 10. Logout functionality
    await pages.salesPage.logout();
    await expect(pages.loginPage.signInSubmitButton).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
