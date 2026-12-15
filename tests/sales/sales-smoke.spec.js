const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../pages/LoginPage');
const { SalesPage } = require('../../pages/sales/SalesPage');
const { CustomerRequirementsPage } = require('../../pages/sales/CustomerRequirementsPage');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA } = require('../../utils/testData');

test.describe.serial('Sales Smoke Suite', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {LoginPage} */
  let loginPage;
  /** @type {SalesPage} */
  let salesPage;
  /** @type {CustomerRequirementsPage} */
  let crPage;
  /** @type {string|null} */
  let createdProjectId = null;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    page = await context.newPage();
    loginPage = new LoginPage(page);
    salesPage = new SalesPage(page);
    crPage = new CustomerRequirementsPage(page);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safeName = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/smoke-fail-${safeName}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('Scenario 1: Login as Sales user', async () => {
    test.setTimeout(60000);
    await loginPage.open();
    await expect(loginPage.platformHeading).toBeVisible();
    await loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });
  });

  test('Scenario 2: Sales Navigation to Customer Requirement', async () => {
    test.setTimeout(60000);
    await expect(page.getByText('Sales Manager').first()).toBeVisible();
    await salesPage.openCustomerDrawings();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);
    await expect(crPage.pageHeading).toBeVisible({ timeout: 30000 });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
  });

  test('Scenario 4: Mandatory Field Validation on Add Requirement form', async () => {
    test.setTimeout(60000);
    await crPage.openAddRequirementForm();
    expect(await crPage.isSaveDisabled()).toBe(true);
    await expect(crPage.addRequirementsBtn).toBeDisabled();
    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
    await expect(crPage.addRequirementsBtn).toBeHidden({ timeout: 10000 });
  });

  test('Scenario 3: Customer Requirement Creation', async () => {
    test.setTimeout(120000);
    await crPage.openAddRequirementForm();
    await crPage.fillClientDetails(CLIENT_TEST_DATA);
    await expect(crPage.clientNameInput).toHaveValue(new RegExp(CLIENT_TEST_DATA.clientName, 'i'));

    const smokeDrawing = {
      ...SALES_DRAWINGS_DATA.part1,
      number: `DRW-SMK-${Date.now().toString().slice(-4)}`,
      description: 'Sales Smoke Test Drawing',
    };
    await crPage.fillDrawingRow(0, smokeDrawing);

    await expect(crPage.addRequirementsBtn).toBeEnabled();
    createdProjectId = await crPage.saveRequirement();
    if (!createdProjectId) {
      const createdRows = crPage.tableRows
        .filter({ hasText: new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
        .filter({ hasText: '1 Drawing' })
        .filter({ hasText: 'Created' });
      await createdRows.first().waitFor({ state: 'visible', timeout: 30000 });
      const texts = await createdRows.allInnerTexts();
      createdProjectId = texts
        .map((t) => t.match(/PRO-\d{4}-\d+/)?.[0])
        .filter(Boolean)
        .sort()
        .reverse()[0] || null;
    }

    expect(createdProjectId).toBeTruthy();
    await expect(crPage.getRequirementRow(createdProjectId)).toBeVisible({ timeout: 30000 });
  });

  test('Scenario 5: Edit and Update Customer Requirement', async () => {
    test.setTimeout(120000);
    expect(createdProjectId).toBeTruthy();
    await crPage.openEditRequirement(createdProjectId);
    await crPage.updateAndSaveRequirement({
      drawings: [
        {
          rowIndex: 0,
          data: { notes: 'Updated via Sales Smoke Suite' },
        },
      ],
    });
    await expect(crPage.getRequirementRow(createdProjectId)).toBeVisible({ timeout: 30000 });
  });

  test('Scenario 6: Status Verification and Persistence', async () => {
    test.setTimeout(90000);
    expect(createdProjectId).toBeTruthy();
    const statusBefore = await crPage.getRequirementStatus(createdProjectId);
    expect(statusBefore).toContain('Created');

    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    const statusAfter = await crPage.getRequirementStatus(createdProjectId);
    expect(statusAfter).toContain('Created');
  });
});
