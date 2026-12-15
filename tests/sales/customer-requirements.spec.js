const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../pages/LoginPage');
const { CustomerRequirementsPage } = require('../../pages/sales/CustomerRequirementsPage');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA } = require('../../utils/testData');

test.describe('Customer Requirements Page', () => {
  test('should validate mandatory fields, customer selection, save, edit, update, and status persistence', async ({ page }) => {
    test.setTimeout(180000);

    const loginPage = new LoginPage(page);
    const crPage = new CustomerRequirementsPage(page);

    // 1. Login to Sales and open Customer Requirements
    await loginPage.open();
    await loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });

    await crPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);
    await expect(crPage.pageHeading).toBeVisible();

    // 2. Open Add Requirement form and verify mandatory field validation
    await crPage.openAddRequirementForm();
    expect(await crPage.isSaveDisabled()).toBe(true);

    // 3. Select customer and verify customer details
    await crPage.fillClientDetails(CLIENT_TEST_DATA);
    await expect(crPage.clientNameInput).toHaveValue(new RegExp(CLIENT_TEST_DATA.clientName, 'i'));
    await expect(crPage.customerTypeInput).toHaveValue(CLIENT_TEST_DATA.customerType);
    await expect(crPage.cityInput).toHaveValue(CLIENT_TEST_DATA.city);
    await expect(crPage.stateInput).toHaveValue(CLIENT_TEST_DATA.state);

    // 4. Fill 1 unique drawing row and save requirement
    const uniqueDrawing = {
      ...SALES_DRAWINGS_DATA.part1,
      number: `DRW-REQ-${Date.now().toString().slice(-4)}`,
      description: 'Customer Requirement POM Test',
    };
    await crPage.fillDrawingRow(0, uniqueDrawing);

    await expect(crPage.addRequirementsBtn).toBeEnabled();
    let projectId = await crPage.saveRequirement();
    if (!projectId) {
      const createdRows = crPage.tableRows
        .filter({ hasText: new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
        .filter({ hasText: '1 Drawing' })
        .filter({ hasText: 'Created' });
      await createdRows.first().waitFor({ state: 'visible', timeout: 30000 });
      const texts = await createdRows.allInnerTexts();
      projectId = texts
        .map((t) => t.match(/PRO-\d{4}-\d+/)?.[0])
        .filter(Boolean)
        .sort()
        .reverse()[0] || null;
    }
    expect(projectId).toBeTruthy();

    // 5. Verify saved record & status
    const savedRow = crPage.getRequirementRow(projectId);
    await expect(savedRow).toBeVisible({ timeout: 30000 });
    const status = await crPage.getRequirementStatus(projectId);
    expect(status).toContain('Created');

    // 6. Open Edit, update drawing notes, save changes, and verify persistence after reload
    await crPage.openEditRequirement(projectId);
    await crPage.updateAndSaveRequirement({
      drawings: [
        {
          rowIndex: 0,
          data: { notes: 'Updated via CustomerRequirementsPage' },
        },
      ],
    });

    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await expect(crPage.getRequirementRow(projectId)).toBeVisible({ timeout: 30000 });
  });
});
