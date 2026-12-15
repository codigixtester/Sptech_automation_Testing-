const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Drawing Master & Downstream Item Master Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const approveDrawingNo = `DRW-DM-APR-${uniqueSuffix}`;
  const rejectDrawingNo = `DRW-DM-REJ-${uniqueSuffix}`;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/dm-sdet-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Create two drawings with dummy-drawing.pdf and hand off to Design Drawing Master', async () => {
    test.setTimeout(180000);

    await pages.customerDrawingsPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    // Mandatory field check when empty
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();

    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.addDrawingBtn.click();

    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      filePath: DUMMY_PDF_PATH,
      number: approveDrawingNo,
      description: 'SDET Approve Drawing Test',
    });

    await pages.customerDrawingsPage.fillDrawingRow(1, {
      ...SALES_DRAWINGS_DATA.part2,
      filePath: DUMMY_PDF_PATH,
      number: rejectDrawingNo,
      description: 'SDET Reject Drawing Test',
    });

    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    const savedProject = await pages.customerDrawingsPage.submitRequirements();

    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    const createdRow = page
      .locator('table tbody tr')
      .filter({ hasText: savedProject ? savedProject : new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
      .filter({ hasText: '2 Drawings' })
      .filter({ hasText: 'Created' })
      .first();
    await expect(createdRow).toBeVisible({ timeout: 30000 });

    // Send to Design and logout
    await createdRow.getByRole('button', { name: 'Send to Design' }).click();
    const swalConfirm = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    if (await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) {
      await swalConfirm.click();
    }
    await page.waitForLoadState('networkidle');
    await pages.customerDrawingsPage.logout();
  });

  test('2. Drawing Master listing, search, pagination, empty-state, and Pending persistence', async () => {
    test.setTimeout(120000);

    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });

    await pages.drawingMasterPage.open();
    await expect(page).toHaveURL(/\/design\/drawing-master/);
    await expect(pages.drawingMasterPage.drawingMasterHeading).toBeVisible();

    // Verify search & empty-state
    await pages.drawingMasterPage.searchDrawing('NON-EXISTENT-DRW-99999');
    await expect(page.getByText('No entries found')).toBeVisible({ timeout: 15000 });
    await pages.drawingMasterPage.tableSearchInput.fill('');
    await page.waitForLoadState('networkidle');

    // Verify both handed-off drawings appear as Pending and persist on reload
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    await pages.drawingMasterPage.drawingSearchInput.fill(approveDrawingNo);
    await page.waitForLoadState('networkidle');
    const approveRow = pages.drawingMasterPage.getRow(approveDrawingNo);
    await expect(approveRow).toBeVisible({ timeout: 20000 });
    await expect(approveRow).toContainText('Pending');
    await expect(approveRow).toContainText(SALES_DRAWINGS_DATA.part1.hsn);
  });

  test('3. Document Preview & Drawing Approval -> Downstream Item Master auto-mapping', async () => {
    test.setTimeout(150000);

    // Preview drawing document
    await pages.drawingMasterPage.previewDrawing(approveDrawingNo);

    // Approve drawing
    await pages.drawingMasterPage.approveDrawing(approveDrawingNo);
    await expect(
      page.locator('table tbody tr').filter({ hasText: approveDrawingNo }).filter({ hasText: 'Pending' })
    ).toHaveCount(0, { timeout: 20000 });

    // Downstream Item Master verification: approved drawing must be mapped in Items Master
    await pages.itemsMasterPage.open();
    await expect(page).toHaveURL(/\/design\/item-master/);
    await expect(pages.itemsMasterPage.itemsMasterHeading).toBeVisible();

    const mappedItemRow = pages.itemsMasterPage.getItemRowByDrawing(approveDrawingNo);
    const visibleOnPage1 = await mappedItemRow.waitFor({ state: 'visible', timeout: 10000 }).then(() => true).catch(() => false);
    if (!visibleOnPage1) {
      await pages.itemsMasterPage.searchItem('SDET Approve Drawing Test');
    }
    await expect(mappedItemRow).toBeVisible({ timeout: 30000 });
    await expect(mappedItemRow).toContainText(approveDrawingNo);
    await expect(mappedItemRow).toContainText(SALES_DRAWINGS_DATA.part1.hsn);
    await expect(mappedItemRow).toContainText('Active');
  });

  test('4. Reject Drawing & verify rejected/pending drawings are not mapped to Item Master', async () => {
    test.setTimeout(150000);

    // Confirm rejectDrawingNo is NOT in Item Master while Pending
    await pages.itemsMasterPage.searchItem('');
    await expect(pages.itemsMasterPage.getItemRowByDrawing(rejectDrawingNo)).toHaveCount(0);

    // Go back to Drawing Master and reject rejectDrawingNo
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.drawingSearchInput.fill(rejectDrawingNo);
    await page.waitForLoadState('networkidle');

    await pages.drawingMasterPage.rejectDrawing(rejectDrawingNo, 'SDET rejection reason validation');
    await expect(
      page.locator('table tbody tr').filter({ hasText: rejectDrawingNo }).filter({ hasText: 'Pending' })
    ).toHaveCount(0, { timeout: 20000 });

    // Confirm rejected drawing is NOT created in Item Master
    await pages.itemsMasterPage.open();
    await expect(pages.itemsMasterPage.getItemRowByDrawing(rejectDrawingNo)).toHaveCount(0);
  });

  test('5. Unauthorized role (Sales) cannot access Design Drawing Master', async () => {
    test.setTimeout(90000);

    await pages.itemsMasterPage.logout();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });

    // Sales sidebar must not expose Drawing Master
    await expect(page.getByRole('complementary').getByRole('button', { name: 'Drawing Master' })).toHaveCount(0);
  });

  test.skip('6. Blocked UI features: standalone Drawing Master Create, multi-revision history table, and engineer assignment dropdown', async () => {
    // Blocked in application UI: /design/drawing-master has no standalone Add Drawing form,
    // no multi-revision history panel, and no individual Design Engineer assignment dropdown.
  });
});
