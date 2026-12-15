const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Design Drawing Master Creation', () => {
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
    pages = new PageFactory(page);

    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });
  });

  test.afterEach(async ({ }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/dm-master-fail-${safe}.png`, fullPage: true }).catch(() => { });
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('Scenario 2: should validate mandatory fields and prevent incomplete drawing creation', async () => {
    test.setTimeout(120000);

    await pages.customerDrawingsPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    // Verify empty form cannot be submitted
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();

    // Fill only client details (leaving mandatory drawing row fields empty)
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await expect(pages.customerDrawingsPage.clientNameInput).toHaveValue(new RegExp(CLIENT_TEST_DATA.clientName, 'i'));

    // Verify incomplete record still cannot be saved
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();
    await expect(pages.customerDrawingsPage.drawingRows.nth(0).getByPlaceholder('DRW-1001')).toHaveValue('');
  });

  test('Scenario 3: Negative & Field Validations - spaces-only, partial fields, placeholders, and dropdown options', async () => {
    test.setTimeout(120000);

    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    // Verify field placeholders & dropdown options
    const row = pages.customerDrawingsPage.drawingRows.nth(0);
    await expect(pages.customerDrawingsPage.projectNameInput).toBeVisible();
    await expect(pages.customerDrawingsPage.clientNameInput).toBeVisible();
    await expect(row.getByPlaceholder('DRW-1001')).toBeVisible();
    await expect(row.getByPlaceholder('Aluminum Frame')).toBeVisible();
    await expect(row.getByPlaceholder('HSN Code')).toBeVisible();

    const drawingTypeOptions = await row.locator('select[name$=".drawing_type"] option').allInnerTexts();
    expect(drawingTypeOptions.some((o) => /Part/i.test(o))).toBe(true);
    expect(drawingTypeOptions.some((o) => /Assembly/i.test(o))).toBe(true);

    // Enter Drawing Number only -> submit remains disabled
    await row.getByPlaceholder('DRW-1001').fill('DRW-ONLY-001');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();

    // Enter spaces-only in Description -> submit remains disabled
    await row.getByPlaceholder('Aluminum Frame').fill('   ');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();
  });

  test('Scenario 4: Cancel/Close behavior should discard unsaved drawing data', async () => {
    test.setTimeout(120000);
    const unsavedNo = `DRW-UNSAVED-${Date.now().toString().slice(-4)}`;

    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    await pages.customerDrawingsPage.drawingRows.nth(0).getByPlaceholder('DRW-1001').fill(unsavedNo);

    // Return to listing without saving and verify unsaved record is not stored
    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => { });
    await expect(page.locator('table tbody tr').filter({ hasText: unsavedNo })).toHaveCount(0);
  });

  test('Scenario 6: Edit and Update Drawing Name and Revision and verify persistence', async () => {
    test.setTimeout(180000);
    const editDrawingNo = `DRW-EDIT-${Date.now().toString().slice(-4)}`;

    // 1. Create a drawing requirement to edit
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      number: editDrawingNo,
      description: 'Initial Drawing Name',
      rev: 'A',
    });

    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    let projectId = await pages.customerDrawingsPage.submitRequirements();
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => { });
    if (!projectId) {
      const createdRows = page.locator('table tbody tr')
        .filter({ hasText: new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
        .filter({ hasText: '1 Drawing' })
        .filter({ hasText: 'Created' });
      await createdRows.first().waitFor({ state: 'visible', timeout: 30000 });
      const texts = await createdRows.allInnerTexts();
      projectId = texts.map((t) => t.match(/PRO-\d{4}-\d+/)?.[0]).filter(Boolean).sort().reverse()[0] || null;
    }
    expect(projectId).toBeTruthy();

    // 2. Open Edit Client & Drawings and verify existing details
    const targetRow = page.locator('table tbody tr').filter({ hasText: projectId }).first();
    await expect(targetRow).toBeVisible({ timeout: 30000 });
    await targetRow.locator('button[title="Edit Client & Drawings"]').click();
    await page.getByRole('heading', { name: 'Update Client Requirement' }).waitFor({ state: 'visible', timeout: 15000 });

    const editRow = pages.customerDrawingsPage.drawingRows.nth(0);
    await expect(editRow.getByPlaceholder('Aluminum Frame')).toHaveValue('Initial Drawing Name');
    await expect(editRow.getByPlaceholder('A', { exact: true })).toHaveValue('A');

    // 3. Update Drawing Name and Revision and save
    await editRow.getByPlaceholder('Aluminum Frame').fill('Updated Drawing Name');
    await editRow.getByPlaceholder('A', { exact: true }).fill('B');
    await page.getByRole('button', { name: 'Update Requirement' }).click();
    await page.waitForURL(/\/sales\/customer-drawing\/?$/, { timeout: 45000 });
    await page.waitForLoadState('networkidle');

    // 4. Refresh page, re-open Edit, and verify updated values persisted
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => { });
    const reloadedRow = page.locator('table tbody tr').filter({ hasText: projectId }).first();
    await expect(reloadedRow).toBeVisible({ timeout: 30000 });
    await reloadedRow.locator('button[title="Edit Client & Drawings"]').click();
    await page.getByRole('heading', { name: 'Update Client Requirement' }).waitFor({ state: 'visible', timeout: 15000 });

    const verifiedRow = pages.customerDrawingsPage.drawingRows.nth(0);
    await expect(verifiedRow.getByPlaceholder('Aluminum Frame')).toHaveValue('Updated Drawing Name');
    await expect(verifiedRow.getByPlaceholder('A', { exact: true })).toHaveValue('B');

    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
  });

  test('Scenario 1: should create a drawing requirement, send to Design, and verify it in Design Drawing Master', async () => {
    test.setTimeout(180000);
    const uniqueDrawingNo = `DRW-DM-${Date.now().toString().slice(-4)}`;

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);

    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      filePath: DUMMY_PDF_PATH,
      number: uniqueDrawingNo,
      description: 'Design Drawing Master Creation Test',
    });

    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    const savedProject = await pages.customerDrawingsPage.submitRequirements();

    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => { });
    const createdRow = page
      .locator('table tbody tr')
      .filter({ hasText: savedProject ? savedProject : new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
      .filter({ hasText: 'Created' })
      .first();
    await expect(createdRow).toBeVisible({ timeout: 30000 });

    // Send the created requirement to Design and logout
    await createdRow.getByRole('button', { name: 'Send to Design' }).click();
    const swalConfirm = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    if (await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) {
      await swalConfirm.click();
    }
    await page.waitForLoadState('networkidle');
    await pages.customerDrawingsPage.logout();

    // Login to Design, navigate to Drawing Master, and verify the newly created drawing record
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });

    await pages.drawingMasterPage.open();
    await expect(page).toHaveURL(/\/design\/drawing-master/);
    await expect(pages.drawingMasterPage.drawingMasterHeading).toBeVisible();

    await pages.drawingMasterPage.searchDrawing(uniqueDrawingNo);
    const dmRow = page.locator('table tbody tr').filter({ hasText: uniqueDrawingNo }).first();
    if (!(await dmRow.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false))) {
      await pages.drawingMasterPage.tableSearchInput.fill('');
      await pages.drawingMasterPage.drawingSearchInput.fill(uniqueDrawingNo);
      await page.waitForLoadState('networkidle');
    }

    await expect(dmRow).toBeVisible({ timeout: 20000 });
    await expect(dmRow).toContainText('Design Drawing Master Creation Test');
    await expect(dmRow).toContainText(SALES_DRAWINGS_DATA.part1.hsn);
    await expect(dmRow).toContainText(SALES_DRAWINGS_DATA.part1.type);
    await expect(dmRow).toContainText('Pending');

    // Refresh Drawing Master and verify persistence
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => { });
    await pages.drawingMasterPage.drawingSearchInput.fill(uniqueDrawingNo);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('table tbody tr').filter({ hasText: uniqueDrawingNo }).first()).toBeVisible({ timeout: 20000 });
  });

  test('Scenario 5: Drawing Master Listing, UI, Search, Pagination, and Empty-State verification', async () => {
    test.setTimeout(120000);

    await pages.drawingMasterPage.drawingSearchInput.fill('');
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/\/design\/drawing-master/);
    await expect(pages.drawingMasterPage.drawingMasterHeading).toBeVisible();
    await expect(page.getByRole('button', { name: 'Refresh' })).toBeVisible();
    await expect(pages.drawingMasterPage.drawingSearchInput).toBeVisible();
    await expect(pages.drawingMasterPage.tableSearchInput).toBeVisible();

    // Verify table headers
    for (const col of ['Drawing No', 'Description', 'HSN Code', 'Type', 'Status', 'Preview', 'Actions']) {
      await expect(page.locator('table thead').getByText(col, { exact: false }).first()).toBeVisible();
    }

    // Verify Rows per page selector
    const rowsPerPage = page.getByRole('combobox').first();
    await expect(rowsPerPage).toBeVisible();
    await rowsPerPage.selectOption('25');
    await page.waitForLoadState('networkidle');

    // Verify empty-state for non-existent search query
    await pages.drawingMasterPage.searchDrawing('NON-EXISTENT-DRW-999999');
    await expect(page.getByText('No entries found')).toBeVisible({ timeout: 15000 });
  });
});

