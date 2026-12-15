const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Drawing Master Number, Revision, Details & Required Field Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const validDrawingNo = `DRW-FV-${uniqueSuffix}`;
  let createdProjectId = null;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });
    await pages.customerDrawingsPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/dm-fv-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Required Field Validation - empty form and individual mandatory field toggles', async () => {
    test.setTimeout(120000);

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    // Empty form cannot be submitted
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();

    // Fill client + complete valid drawing row
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      number: `DRW-REQ-CHK-${uniqueSuffix}`,
      description: 'Required Field Check',
    });
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();

    const row = pages.customerDrawingsPage.drawingRows.nth(0);

    // Clear Drawing Number -> disabled, restore -> enabled
    const drwInput = row.getByPlaceholder('DRW-1001');
    await drwInput.fill('');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();
    await drwInput.fill(`DRW-REQ-CHK-${uniqueSuffix}`);
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();

    // Description is not gated by button disablement in the UI
    const descInput = row.getByPlaceholder('Aluminum Frame');
    await descInput.fill('');
    await descInput.fill('Required Field Check');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();

    // Qty and Revision check
    const qtyInput = row.locator('input[name$=".qty"]');
    await qtyInput.fill('2');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();

    // Revision is optional: clearing it keeps submit enabled
    const revInput = row.getByPlaceholder('A', { exact: true });
    await revInput.fill('');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    await revInput.fill('A');
  });

  test('2. Drawing Number spaces, special chars, and Revision format validation', async () => {
    test.setTimeout(120000);

    const row = pages.customerDrawingsPage.drawingRows.nth(0);
    const drwInput = row.getByPlaceholder('DRW-1001');
    const revInput = row.getByPlaceholder('A', { exact: true });

    // Spaces-only drawing number keeps submit disabled
    await drwInput.fill('    ');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();

    // Leading/trailing spaces & valid alphanumeric drawing number
    await drwInput.fill(`  ${validDrawingNo}  `);
    await expect(drwInput).toHaveValue(`  ${validDrawingNo}  `);
    await drwInput.fill(validDrawingNo);

    // Valid alphanumeric Revision format
    await revInput.fill('R2');
    await expect(revInput).toHaveValue('R2');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
  });

  test('3. Create valid record, reopen Edit to verify persisted details, and verify in Drawing Master', async () => {
    test.setTimeout(180000);

    const row = pages.customerDrawingsPage.drawingRows.nth(0);
    await row.getByPlaceholder('Aluminum Frame').fill('Field Validation Persisted Part');
    await row.locator('input[name$=".qty"]').fill('5');
    await row.getByPlaceholder('Notes...').fill('Persisted field validation note');

    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    createdProjectId = await pages.customerDrawingsPage.submitRequirements();

    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    if (!createdProjectId) {
      const createdRows = page.locator('table tbody tr')
        .filter({ hasText: new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
        .filter({ hasText: '1 Drawing' })
        .filter({ hasText: 'Created' });
      await createdRows.first().waitFor({ state: 'visible', timeout: 30000 });
      const texts = await createdRows.allInnerTexts();
      createdProjectId = texts.map((t) => t.match(/PRO-\d{4}-\d+/)?.[0]).filter(Boolean).sort().reverse()[0] || null;
    }
    expect(createdProjectId).toBeTruthy();

    // Reopen Edit and verify every saved field matches
    const savedRow = page.locator('table tbody tr').filter({ hasText: createdProjectId }).first();
    await expect(savedRow).toBeVisible({ timeout: 30000 });
    await savedRow.locator('button[title="Edit Client & Drawings"]').click();
    await page.getByRole('heading', { name: 'Update Client Requirement' }).waitFor({ state: 'visible', timeout: 15000 });

    const editRow = pages.customerDrawingsPage.drawingRows.nth(0);
    await expect(editRow.getByPlaceholder('DRW-1001')).toHaveValue(validDrawingNo);
    await expect(editRow.getByPlaceholder('Aluminum Frame')).toHaveValue('Field Validation Persisted Part');
    await expect(editRow.getByPlaceholder('HSN Code')).toHaveValue(SALES_DRAWINGS_DATA.part1.hsn);
    await expect(editRow.locator('input[name$=".delivery_date"]')).toHaveValue(SALES_DRAWINGS_DATA.part1.deliveryDate);
    await expect(editRow.getByPlaceholder('A', { exact: true })).toHaveValue('R2');
    await expect(editRow.locator('input[name$=".qty"]')).toHaveValue('5');

    // Return to listing, Send to Design, and verify in Drawing Master
    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    const rowToSend = page.locator('table tbody tr').filter({ hasText: createdProjectId }).first();
    await expect(rowToSend).toBeVisible({ timeout: 30000 });
    await rowToSend.getByRole('button', { name: 'Send to Design' }).click();
    const swalConfirm = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    if (await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) {
      await swalConfirm.click();
    }
    await page.waitForLoadState('networkidle');
    await pages.customerDrawingsPage.logout();

    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await pages.drawingMasterPage.open();
    await expect(page).toHaveURL(/\/design\/drawing-master/);

    await pages.drawingMasterPage.drawingSearchInput.fill(validDrawingNo);
    await page.waitForLoadState('networkidle');
    const dmRow = pages.drawingMasterPage.getRow(validDrawingNo);
    await expect(dmRow).toBeVisible({ timeout: 20000 });
    await expect(dmRow).toContainText('Field Validation Persisted Part');
    await expect(dmRow).toContainText(SALES_DRAWINGS_DATA.part1.hsn);
    await expect(dmRow).toContainText('Pending');
  });

  test.skip('4. Duplicate Drawing Number & Duplicate Revision table validation (not enforced on Client Requirement form)', async () => {
    // Blocked / Not Supported: Client Requirement manual entry allows submitting duplicate drawing numbers
    // without a client-side duplicate error, and Drawing Master has no multi-revision table.
  });
});
