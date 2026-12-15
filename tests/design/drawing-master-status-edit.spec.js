const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Drawing Master - Status, Edit/Update, Persistence & Defect Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const approveDrawingNo = `DRW-SE-APR-${uniqueSuffix}`;
  const rejectDrawingNo = `DRW-SE-REJ-${uniqueSuffix}`;
  const editDrawingNo = `DRW-SE-EDT-${uniqueSuffix}`;
  let editProjectId = null;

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
      await page.screenshot({ path: `screenshots/dm-se-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1A. Create requirement, verify default Created status, Edit prefill, and Unsaved Refresh discard', async () => {
    test.setTimeout(180000);

    // Create a requirement to edit
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      filePath: DUMMY_PDF_PATH,
      number: editDrawingNo,
      description: 'Initial SE Description',
      rev: 'A',
      qty: 3,
    });

    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    editProjectId = await pages.customerDrawingsPage.submitRequirements();

    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    if (!editProjectId) {
      const createdRows = page.locator('table tbody tr')
        .filter({ hasText: new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
        .filter({ hasText: '1 Drawing' })
        .filter({ hasText: 'Created' });
      await createdRows.first().waitFor({ state: 'visible', timeout: 30000 });
      const texts = await createdRows.allInnerTexts();
      editProjectId = texts.map((t) => t.match(/PRO-\d{4}-\d+/)?.[0]).filter(Boolean).sort().reverse()[0] || null;
    }
    expect(editProjectId).toBeTruthy();

    // Verify default status is 'Created'
    const row = page.locator('table tbody tr').filter({ hasText: editProjectId }).first();
    await expect(row).toContainText('Created');

    // Open Edit and verify existing details
    await row.locator('button[title="Edit Client & Drawings"]').click();
    await page.getByRole('heading', { name: 'Update Client Requirement' }).waitFor({ state: 'visible', timeout: 15000 });

    const editRow = pages.customerDrawingsPage.drawingRows.nth(0);
    await expect(editRow.getByPlaceholder('DRW-1001')).toHaveValue(editDrawingNo);
    await expect(editRow.getByPlaceholder('Aluminum Frame')).toHaveValue('Initial SE Description');
    await expect(editRow.getByPlaceholder('A', { exact: true })).toHaveValue('A');

    // Modify description, then navigate back WITHOUT saving -> verify unsaved changes are discarded
    await editRow.getByPlaceholder('Aluminum Frame').fill('Unsaved Temp Change');
    await page.goto('/sales/customer-drawing', { waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    await page.locator('table tbody tr').filter({ hasText: editProjectId }).first().locator('button[title="Edit Client & Drawings"]').click();
    await page.getByRole('heading', { name: 'Update Client Requirement' }).waitFor({ state: 'visible', timeout: 15000 });
    await expect(pages.customerDrawingsPage.drawingRows.nth(0).getByPlaceholder('Aluminum Frame')).toHaveValue('Initial SE Description');
  });

  test('1B. Update Description & Revision, Save, Reload & Verify Persistence', async () => {
    test.setTimeout(180000);

    // Update Description & Revision and save
    await pages.customerDrawingsPage.drawingRows.nth(0).getByPlaceholder('Aluminum Frame').fill('Updated SE Description');
    await pages.customerDrawingsPage.drawingRows.nth(0).getByPlaceholder('A', { exact: true }).fill('R3');
    await page.getByRole('button', { name: 'Update Requirement' }).click();
    await page.getByRole('heading', { name: 'Update Client Requirement' }).waitFor({ state: 'hidden', timeout: 30000 });
    await page.waitForLoadState('networkidle');

    // Reload and verify updated values persisted while unchanged fields retained original values
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await page.locator('table tbody tr').filter({ hasText: editProjectId }).first().locator('button[title="Edit Client & Drawings"]').click();
    await page.getByRole('heading', { name: 'Update Client Requirement' }).waitFor({ state: 'visible', timeout: 15000 });

    const verifiedRow = pages.customerDrawingsPage.drawingRows.nth(0);
    await expect(verifiedRow.getByPlaceholder('Aluminum Frame')).toHaveValue('Updated SE Description');
    await expect(verifiedRow.getByPlaceholder('A', { exact: true })).toHaveValue('R3');
    await expect(verifiedRow.getByPlaceholder('HSN Code')).toHaveValue(SALES_DRAWINGS_DATA.part1.hsn);
    await expect(verifiedRow.locator('input[name$=".qty"]')).toHaveValue('3');

    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
  });

  test('2. Status Transitions (Created -> Design In Review -> Pending -> Approved/Rejected) & Item Master Dependency', async () => {
    test.setTimeout(180000);

    // Create 2 drawings and send to Design
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.addDrawingBtn.click();

    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      filePath: DUMMY_PDF_PATH,
      number: approveDrawingNo,
      description: 'Status Approve SE Test',
    });
    await pages.customerDrawingsPage.fillDrawingRow(1, {
      ...SALES_DRAWINGS_DATA.part2,
      filePath: DUMMY_PDF_PATH,
      number: rejectDrawingNo,
      description: 'Status Reject SE Test',
    });

    const savedProject = await pages.customerDrawingsPage.submitRequirements();
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    const createdRow = page
      .locator('table tbody tr')
      .filter({ hasText: savedProject ? savedProject : new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
      .filter({ hasText: '2 Drawings' })
      .filter({ hasText: 'Created' })
      .first();
    await expect(createdRow).toBeVisible({ timeout: 30000 });
    await createdRow.getByRole('button', { name: 'Send to Design' }).click();
    const swalConfirm = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    if (await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) {
      await swalConfirm.click();
    }
    await page.waitForLoadState('networkidle');
    await pages.customerDrawingsPage.logout();

    // Login as Design -> verify Pending status & persistence after reload
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await pages.drawingMasterPage.open();

    await pages.drawingMasterPage.drawingSearchInput.fill(approveDrawingNo);
    await page.waitForLoadState('networkidle');
    await expect(pages.drawingMasterPage.getRow(approveDrawingNo)).toContainText('Pending', { timeout: 20000 });

    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await pages.drawingMasterPage.drawingSearchInput.fill(approveDrawingNo);
    await page.waitForLoadState('networkidle');
    await expect(pages.drawingMasterPage.getRow(approveDrawingNo)).toContainText('Pending', { timeout: 20000 });

    // Approve first drawing -> verify downstream Item Master auto-mapping
    await pages.drawingMasterPage.approveDrawing(approveDrawingNo);
    await pages.itemsMasterPage.open();
    const mappedRow = pages.itemsMasterPage.getItemRowByDrawing(approveDrawingNo);
    await expect(mappedRow).toBeVisible({ timeout: 30000 });
    await expect(mappedRow).toContainText('Active');

    // Reject second drawing -> verify it is NOT mapped in Item Master
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.drawingSearchInput.fill(rejectDrawingNo);
    await page.waitForLoadState('networkidle');
    await pages.drawingMasterPage.rejectDrawing(rejectDrawingNo, 'SE Reject Status Test');

    await pages.itemsMasterPage.open();
    await expect(pages.itemsMasterPage.getItemRowByDrawing(rejectDrawingNo)).toHaveCount(0);
  });

  test('3. Negative & Unauthorized Role Checks', async () => {
    test.setTimeout(90000);

    // Non-existent drawing search in Drawing Master
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.searchDrawing('NON-EXISTENT-SE-999999');
    await expect(page.getByText('No entries found')).toBeVisible({ timeout: 15000 });

    // Unauthorized role (Sales) cannot access Drawing Master via sidebar
    await pages.drawingMasterPage.logout();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });
    await expect(page.getByRole('complementary').getByRole('button', { name: 'Drawing Master' })).toHaveCount(0);
  });

  test.skip('4. Blocked UI Features: Active/Inactive toggle, Status Filter dropdown, and inline Drawing Master Edit', async () => {
    // Blocked: /design/drawing-master does not provide Active/Inactive toggles, a Status Filter dropdown,
    // or inline Edit buttons on Drawing Master rows.
  });
});
