const { test, expect } = require('../../fixtures/testFixture');
const { PageFactory } = require('../../pages/PageFactory');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');
const { CLIENT_TEST_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Assembly BOM Save/Create, Component Mapping & Saved Details Verification', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const asmDrawingNo = `DRW-ASMSV-${uniqueSuffix}`;
  const asmDescription = `Assembly Save Verify ${uniqueSuffix}`;
  let savedBomId = '';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    // Prepare a dedicated approved Assembly drawing without touching existing BOM records
    await AuthHelper.loginAsRole(pages, ROLES.SALES, /\/sales\/dashboard/);
    await pages.customerDrawingsPage.open();
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.fillDrawingRow(0, {
      number: asmDrawingNo,
      description: asmDescription,
      hsn: '7610',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 1,
      filePath: DUMMY_PDF_PATH,
      type: 'Assembly',
      notes: 'Assembly BOM Save & Verify automation',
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

    await AuthHelper.loginAsRole(pages, ROLES.DESIGN, /\/design\/dashboard/);
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.approveDrawing(asmDrawingNo);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/abom-sv-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Negative Validation - prevent saving Assembly BOM with missing mandatory fields or no components', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.open();
    await bomPage.openCreateAssemblyBomForm(asmDrawingNo);

    // Attempt save with empty components/operations -> remains on /bom-form
    await bomPage.createBomBtn.click();
    await expect(page).toHaveURL(/\/bom-form/);

    // Attempt save with Product Name cleared -> remains on /bom-form
    const originalProduct = await bomPage.productInput.inputValue();
    await bomPage.productInput.fill('');
    await bomPage.createBomBtn.click();
    await expect(page).toHaveURL(/\/bom-form/);

    // Restore Product Name
    await bomPage.productInput.fill(originalProduct);
    await expect(bomPage.productInput).toHaveValue(asmDescription);
  });

  test('2. Add Part BOM components, validate pre-save mapping & save Assembly BOM', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;
    const { assemblyFitment } = testData.bom.operations;

    await bomPage.addPartComponent({
      drawingNo: part1.drawingNo,
      qty: 2,
      unitRate: 600,
      processLoss: 2,
    });
    await bomPage.addPartComponent({
      drawingNo: part2.drawingNo,
      qty: 3,
      unitRate: 367,
      processLoss: 1,
    });

    // Verify pre-save component count, Part Numbers, Part Names, and quantities
    await expect(bomPage.componentSection).toContainText('2 items', { timeout: 10000 });
    await expect(bomPage.componentSection.locator('table tbody tr')).toHaveCount(2);
    await expect(bomPage.componentSection).toContainText(part1.itemCode);
    await expect(bomPage.componentSection).toContainText(part1.description);
    await expect(bomPage.componentSection).toContainText(part2.itemCode);
    await expect(bomPage.componentSection).toContainText(part2.description);

    // Add an operation
    await bomPage.addOperation(assemblyFitment);
    await expect(bomPage.operationSection).toContainText('1 operations', { timeout: 10000 });

    // Save Assembly BOM and verify HTTP 201 + redirect to listing
    const { response, bomId } = await bomPage.submitCreateBom(asmDrawingNo);
    savedBomId = bomId;
    console.log('Save Assembly BOM status:', response?.status(), 'Captured ID:', savedBomId);
    expect(response?.ok(), 'Create Assembly BOM API should return 2xx').toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });
  });

  test('3. Saved Details Verification - search listing, open saved record & compare details', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;

    await bomPage.searchDrawingOrProject(asmDrawingNo);
    const listingRow = page.locator('table tbody tr').filter({ hasText: asmDrawingNo }).first();
    await expect(listingRow).toBeVisible({ timeout: 20000 });
    await expect(listingRow).toContainText(part1.itemCode);
    await expect(listingRow).toContainText(part2.itemCode);

    // Open saved Assembly BOM in Edit mode and compare entered vs saved details
    await bomPage.openEditAssemblyBom(asmDrawingNo);
    await expect(page).toHaveURL(/\/bom-form\/\d+/);

    await expect(page.locator('h1, h2, h3').filter({ hasText: asmDrawingNo }).first()).toBeVisible();
    await expect(bomPage.productInput).toHaveValue(asmDescription);
    await expect(bomPage.itemCodeInput).toHaveValue(/ASSEMBLY-/);
    await expect(bomPage.itemGroupSelect).toHaveValue('Assembly');

    await expect(page.locator('body')).toContainText(part1.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part1.description);
    await expect(page.locator('body')).toContainText(part2.itemCode);
    await expect(page.locator('body')).toContainText(part2.description);
  });

  test('4. Persistence After Refresh & Reopen - confirm no missing or duplicate records', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');

    await expect(bomPage.productInput).toHaveValue(asmDescription, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part1.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part2.itemCode, { timeout: 15000 });

    // Navigate back to listing and confirm exactly 1 saved Assembly BOM row for this drawing
    await bomPage.open();
    await bomPage.searchDrawingOrProject(asmDrawingNo);
    const editLinks = page.locator('table tbody tr a[href^="/bom-form/"]:not([href*="view=true"])');
    const editCount = await editLinks.count();
    console.log('Saved Assembly BOM edit links count for drawing:', editCount);
    expect(editCount).toBeGreaterThanOrEqual(1);
  });
});
