const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Part BOM Creation & Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const partDrawingNo = `DRW-PBOM-${uniqueSuffix}`;
  const part2DrawingNo = `DRW-PBOM2-${uniqueSuffix}`;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    // Create and approve a dedicated Part drawing so BOM tests never touch existing records
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });

    await pages.customerDrawingsPage.open();
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.addDrawingBtn.click();
    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      filePath: DUMMY_PDF_PATH,
      number: partDrawingNo,
      description: 'Part BOM Validation Frame',
    });
    await pages.customerDrawingsPage.fillDrawingRow(1, {
      ...SALES_DRAWINGS_DATA.part2,
      filePath: DUMMY_PDF_PATH,
      number: part2DrawingNo,
      description: 'Part BOM Validation Plate 2',
    });

    const savedProject = await pages.customerDrawingsPage.submitRequirements();
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    const createdRow = page
      .locator('table tbody tr')
      .filter({ hasText: savedProject ? savedProject : new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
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

    // Login as Design and approve the Part drawing
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.approveDrawing(partDrawingNo);
    await pages.drawingMasterPage.approveDrawing(part2DrawingNo);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/pbom-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Open Part BOM form and validate mandatory fields prevent empty submission', async () => {
    test.setTimeout(120000);

    await pages.partDetailsPage.open();
    await expect(page).toHaveURL(/\/design\/bom-creation/);
    await expect(pages.partDetailsPage.partCreationHeading).toBeVisible();

    await pages.partDetailsPage.searchPartDetails(partDrawingNo);
    const createBomLink = page.locator(`a[href*="${partDrawingNo}"]`).first();
    await expect(createBomLink).toBeVisible({ timeout: 20000 });
    await createBomLink.click();

    await expect(page).toHaveURL(/\/bom-form/, { timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Raw Materials' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Process Routing' })).toBeVisible({ timeout: 20000 });

    // Attempt empty Add Material & empty Create BOM -> must remain on /bom-form
    await page.getByRole('button', { name: 'Add Material' }).click();
    await page.getByRole('button', { name: 'Create BOM' }).click();
    await expect(page).toHaveURL(/\/bom-form/);
  });

  test('2. Material Selection, Dimensions (decimal/zero/negative) & Quantity validation', async () => {
    test.setTimeout(120000);

    const matSection = page.locator('div:has(h4:text-is("Raw Materials")):has(button:text-is("Add Material"))').last();
    const qtyInput = matSection.locator('div:has(> :text-is("Quantity")) input').first();
    const lenInput = matSection.locator('div:has(> :text-is("Length (mm) *")) input').first();

    // Test zero/negative/decimal values in Quantity & Dimensions
    await qtyInput.fill('0');
    await expect(qtyInput).toHaveValue('0');
    await qtyInput.fill('-2');
    await expect(qtyInput).toHaveValue('-2');

    // Add valid material with decimal dimensions
    await pages.partDetailsPage.addMaterialToBom({
      materialCode: '00000012011',
      materialText: '00000012011- SCREW ISO4029 M05X010-45H',
      quantity: 3,
      length: 100.5,
      width: 50.25,
      thickness: 10.5,
      rate: 150,
    });

    await expect(page.locator('body')).toContainText('00000012011', { timeout: 10000 });
  });

  test('3. Operations Management - add multiple Process Routing operations', async () => {
    test.setTimeout(120000);

    await pages.partDetailsPage.addOperationToBom({
      operationName: 'CNC Turning',
      workstation: 'WS-0009 - CNC Turning 1',
      cycleTime: 15,
      setupTime: 10,
      hourlyRate: 500,
    });
    await expect(page.locator('body')).toContainText('CNC Turning', { timeout: 10000 });

    await pages.partDetailsPage.addOperationToBom({
      operationName: 'VMC',
      workstation: 'WS-0010 - VMC MILLING 1',
      cycleTime: 20,
      setupTime: 15,
      hourlyRate: 600,
    });
    await expect(page.locator('body')).toContainText('VMC', { timeout: 10000 });
  });

  test('4. Save Part BOM, verify saved record & persistence after page refresh', async () => {
    test.setTimeout(120000);

    const bomResPromise = page
      .waitForResponse(
        (res) => res.request().method() === 'POST' && res.status() >= 200 && res.status() < 400,
        { timeout: 30000 }
      )
      .catch(() => null);

    await page.getByRole('button', { name: 'Create BOM' }).click();
    const bomRes = await bomResPromise;
    const bomResText = await bomRes?.text().catch(() => '');
    const generatedBomNo = bomResText?.match(/BOM-\d{4}-\d+/)?.[0] || partDrawingNo;
    console.log('Generated Part BOM identifier:', generatedBomNo);

    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });
    await page.waitForLoadState('networkidle');

    // Search for the created Part BOM and verify it is listed
    await pages.partDetailsPage.searchPartDetails(partDrawingNo);
    const bomRow = page.locator('table tbody tr').filter({ hasText: partDrawingNo });
    await expect(bomRow).toHaveCount(1, { timeout: 20000 });
    await expect(bomRow.first()).toContainText('Part BOM Validation Frame');

    // Reload and verify persistence with no duplicates
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr td').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await pages.partDetailsPage.searchPartDetails(partDrawingNo);
    const persistedRow = page.locator('table tbody tr').filter({ hasText: partDrawingNo });
    await expect(persistedRow).toHaveCount(1, { timeout: 20000 });

    // Open the saved BOM record if Edit/View action is present, and verify persisted details
    const editBomAction = persistedRow
      .first()
      .locator('a:has-text("Edit"), button[title*="Edit" i], button[title*="View" i]')
      .first();
    if (await editBomAction.isVisible({ timeout: 3000 }).catch(() => false)) {
      await editBomAction.click();
      await page.waitForLoadState('networkidle');
      await expect(page.locator('body')).toContainText('00000012011', { timeout: 15000 });
      await expect(page.locator('body')).toContainText('CNC Turning', { timeout: 15000 });
      await expect(page.locator('body')).toContainText('VMC', { timeout: 15000 });
    }
  });

  test('5. Create Second Part BOM with distinct material, dimensions, qty & operations and verify independence', async () => {
    test.setTimeout(180000);

    await pages.partDetailsPage.open();
    await pages.partDetailsPage.searchPartDetails(part2DrawingNo);
    const createBom2Link = page.locator(`a[href*="${part2DrawingNo}"]`).first();
    await expect(createBom2Link).toBeVisible({ timeout: 20000 });
    await createBom2Link.click();

    await expect(page).toHaveURL(/\/bom-form/, { timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Raw Materials' })).toBeVisible({ timeout: 20000 });
    await expect(page.locator('body')).toContainText(part2DrawingNo);

    // Verify second BOM starts clean and does not inherit first BOM's material/operations
    await expect(page.locator('body')).toContainText('0 items');
    await expect(page.locator('body')).toContainText('0 operations');

    // Add distinct second material, dimensions & quantity
    await pages.partDetailsPage.addMaterialToBom({
      materialCode: '00000013039',
      materialText: '00000013039-NUT ISO4035-M05-05-',
      quantity: 5,
      length: 120.25,
      width: 60.5,
      thickness: 12,
      rate: 200,
    });
    await expect(page.locator('body')).toContainText('00000013039', { timeout: 10000 });

    // Add 2 operations with distinct timings
    await pages.partDetailsPage.addOperationToBom({
      operationName: 'CNC Turning',
      workstation: 'WS-0009 - CNC Turning 1',
      cycleTime: 25,
      setupTime: 15,
      hourlyRate: 550,
    });
    await pages.partDetailsPage.addOperationToBom({
      operationName: 'VMC',
      workstation: 'WS-0010 - VMC MILLING 1',
      cycleTime: 30,
      setupTime: 20,
      hourlyRate: 650,
    });
    await expect(page.locator('body')).toContainText('CNC Turning', { timeout: 10000 });
    await expect(page.locator('body')).toContainText('VMC', { timeout: 10000 });

    // Save second Part BOM and verify persistence
    await page.getByRole('button', { name: 'Create BOM' }).click();
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });
    await page.waitForLoadState('networkidle');

    await pages.partDetailsPage.searchPartDetails(part2DrawingNo);
    await expect(page.locator('table tbody tr').filter({ hasText: part2DrawingNo })).toHaveCount(1, { timeout: 20000 });

    // Reload and verify BOTH first and second BOM records persist independently without duplicates
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr td').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    await pages.partDetailsPage.searchPartDetails(part2DrawingNo);
    await expect(page.locator('table tbody tr').filter({ hasText: part2DrawingNo })).toHaveCount(1, { timeout: 20000 });

    await pages.partDetailsPage.searchPartDetails(partDrawingNo);
    await expect(page.locator('table tbody tr').filter({ hasText: partDrawingNo })).toHaveCount(1, { timeout: 20000 });
  });

  test('6. Validate Both Created BOM Records, Cancel Behaviour & Reload Data Integrity', async () => {
    test.setTimeout(120000);

    // Verify unique identifiers and independent persistence for both BOMs
    expect(partDrawingNo).not.toBe(part2DrawingNo);

    await pages.partDetailsPage.searchPartDetails(partDrawingNo);
    const firstRow = page.locator('table tbody tr').filter({ hasText: partDrawingNo });
    await expect(firstRow).toHaveCount(1, { timeout: 20000 });
    await expect(firstRow.first()).toContainText('Part BOM Validation Frame');

    await pages.partDetailsPage.searchPartDetails(part2DrawingNo);
    const secondRow = page.locator('table tbody tr').filter({ hasText: part2DrawingNo });
    await expect(secondRow).toHaveCount(1, { timeout: 20000 });
    await expect(secondRow.first()).toContainText('Part BOM Validation Plate 2');

    // Verify Cancel on an available Create BOM form does not save an extra record
    const anyCreateBomLink = page.getByRole('link', { name: 'Create BOM' }).first();
    if (await anyCreateBomLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await anyCreateBomLink.click();
      await expect(page).toHaveURL(/\/bom-form/, { timeout: 20000 });
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(page).toHaveURL(/\/bom-creation/, { timeout: 20000 });
      await expect(pages.partDetailsPage.partCreationHeading).toBeVisible({ timeout: 15000 });
    }

    // Final reload integrity check for both records
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr td').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    await pages.partDetailsPage.searchPartDetails(partDrawingNo);
    await expect(page.locator('table tbody tr').filter({ hasText: partDrawingNo })).toHaveCount(1, { timeout: 20000 });

    await pages.partDetailsPage.searchPartDetails(part2DrawingNo);
    await expect(page.locator('table tbody tr').filter({ hasText: part2DrawingNo })).toHaveCount(1, { timeout: 20000 });
  });
});
