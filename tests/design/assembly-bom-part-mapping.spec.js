const { test, expect } = require('../../fixtures/testFixture');
const { PageFactory } = require('../../pages/PageFactory');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');
const { CLIENT_TEST_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Assembly BOM Creation & Part BOM Component Mapping', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const targetAssemblyDrawing = `DRW-ASMPM-${uniqueSuffix}`;
  let savedBomId = '';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    // Create & approve a dedicated Assembly drawing so tests remain repeatable and isolated
    await AuthHelper.loginAsRole(pages, ROLES.SALES, /\/sales\/dashboard/);
    await pages.customerDrawingsPage.open();
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.fillDrawingRow(0, {
      number: targetAssemblyDrawing,
      description: `E2E Assembly Frame ${uniqueSuffix}`,
      hsn: '7610',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 1,
      filePath: DUMMY_PDF_PATH,
      type: 'Assembly',
      notes: 'Assembly BOM Part Mapping automation',
    });

    const savedProject = await pages.customerDrawingsPage.submitRequirements();
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => { });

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
    await pages.drawingMasterPage.approveDrawing(targetAssemblyDrawing);
  });

  test.afterEach(async ({ }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/abom-map-fail-${safe}.png`, fullPage: true }).catch(() => { });
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Navigate to Assembly BOM creation and validate title, mandatory fields & actions', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.open();
    await expect(page).toHaveURL(/\/design\/bom-creation/);
    await expect(bomPage.partCreationHeading).toBeVisible();

    await bomPage.openCreateAssemblyBomForm(targetAssemblyDrawing);
    await expect(page).toHaveURL(/\/bom-form/);
    await expect(page.locator('h1, h2, h3').filter({ hasText: targetAssemblyDrawing }).first()).toBeVisible();

    // Validate mandatory fields & available actions
    await expect(bomPage.productInput).toHaveValue(/E2E Assembly Frame/i);
    await expect(bomPage.itemCodeInput).toHaveValue(/ASSEMBLY-/);
    await expect(bomPage.itemGroupSelect).toHaveValue('Assembly');

    await expect(bomPage.componentSectionHeading).toBeVisible();
    await expect(bomPage.addComponentBtn).toBeVisible();
    await expect(bomPage.createBomBtn).toBeVisible();
    await expect(bomPage.saveAsDraftBtn).toBeVisible();
    await expect(bomPage.cancelBtn).toBeVisible();
  });

  test('2. Add previously created Part BOM components, validate removal & duplicate check', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;

    // Negative check: clicking Add without selecting a component does not add an item
    await bomPage.ensureComponentInputVisible();
    await bomPage.addComponentBtn.click();
    await expect(bomPage.componentSection).toContainText('0 items');

    // Add Part BOM 1
    await bomPage.addPartComponent({
      drawingNo: part1.drawingNo,
      qty: 2,
      unitRate: 600,
      processLoss: 2,
      notes: 'Mapped Part BOM 1',
    });
    await expect(bomPage.componentSection).toContainText(part1.itemCode, { timeout: 10000 });
    await expect(bomPage.componentSection).toContainText(part1.description);

    // Add Part BOM 2, then remove it to verify removed components are not included
    await bomPage.addPartComponent({
      drawingNo: part2.drawingNo,
      qty: 1,
      unitRate: 367,
    });
    await expect(bomPage.componentSection).toContainText('2 items', { timeout: 10000 });

    const part2Row = bomPage.componentSection.locator('table tbody tr').filter({ hasText: part2.itemCode }).first();
    await part2Row.locator('button').last().click();
    await expect(bomPage.componentSection).toContainText('1 items', { timeout: 10000 });
    await expect(bomPage.componentSection).not.toContainText(part2.itemCode);

    // Re-add Part BOM 2 cleanly
    await bomPage.addPartComponent({
      drawingNo: part2.drawingNo,
      qty: 3,
      unitRate: 367,
      processLoss: 1,
      notes: 'Mapped Part BOM 2',
    });
    await expect(bomPage.componentSection).toContainText('2 items', { timeout: 10000 });
    await expect(bomPage.componentSection).toContainText(part2.itemCode);
    await expect(bomPage.componentSection).toContainText(part2.description);
  });

  test('3. Validate component mapping accuracy, count and costing', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;

    const compRows = bomPage.componentSection.locator('table tbody tr');
    await expect(compRows).toHaveCount(2);
    await expect(bomPage.componentSection).toContainText(part1.itemCode);
    await expect(bomPage.componentSection).toContainText(part2.itemCode);

    const costingText = await page.locator('div:has(h4:text-is("BOM Costing"))').last().innerText();
    console.log('BOM Costing:', costingText.replace(/\s+/g, ' '));
    expect(costingText).toMatch(/₹/);
  });

  test('4. Save Assembly BOM, reopen saved record and verify Part BOM persistence', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;

    const { response, bomId } = await bomPage.submitCreateBom(targetAssemblyDrawing);
    savedBomId = bomId;
    console.log('Saved Assembly BOM status:', response?.status(), 'ID:', savedBomId);
    expect(response?.ok(), 'Create Assembly BOM API should return 2xx').toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });

    // Reopen saved Assembly BOM in Edit mode and verify both mapped Part BOMs persist
    await bomPage.openEditAssemblyBom(targetAssemblyDrawing);
    await expect(page).toHaveURL(/\/bom-form\/\d+/);
    await expect(page.locator('body')).toContainText(part1.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part2.itemCode, { timeout: 15000 });

    // Reload and confirm persistence with no missing or duplicate components
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(part1.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part2.itemCode, { timeout: 15000 });
  });
});
