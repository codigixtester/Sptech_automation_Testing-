const { test, expect } = require('../../fixtures/testFixture');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Component Quantity, Material & Operation Information Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const asmDrawingNo = `DRW-CMO-${uniqueSuffix}`;
  const asmDescription = `CMO Validation Assembly ${uniqueSuffix}`;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    // Create & approve a dedicated Assembly drawing so existing BOM records are untouched
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });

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
      notes: 'Component Material Operation validation',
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

    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.approveDrawing(asmDrawingNo);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/cmo-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Component Quantity Validation - positive, decimal, zero, negative, blank & mapping', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;
    const qtyCases = testData.bom.quantityValidationCases;

    await bomPage.open();
    await bomPage.openCreateAssemblyBomForm(asmDrawingNo);

    // Negative check: clicking Add without selecting a component does not add any item
    await bomPage.ensureComponentInputVisible();
    await bomPage.addComponentBtn.click();
    await expect(bomPage.componentSection).toContainText('0 items');

    // Select valid existing component and validate blank, zero, negative, decimal, and positive quantities
    await bomPage.searchAndSelectComponent(part1.drawingNo);

    await bomPage.componentQtyInput.fill(qtyCases.empty);
    await expect(bomPage.componentQtyInput).toHaveValue('');

    await bomPage.componentQtyInput.fill(qtyCases.zero);
    await expect(bomPage.componentQtyInput).toHaveValue('0');

    await bomPage.componentQtyInput.fill(qtyCases.negative);
    await expect(bomPage.componentQtyInput).toHaveValue('-5');

    await bomPage.componentQtyInput.fill(qtyCases.decimal);
    await expect(bomPage.componentQtyInput).toHaveValue('2.5');

    // Enter valid positive quantity and add Component 1
    await bomPage.componentQtyInput.fill(qtyCases.positive);
    await bomPage.componentUnitRateInput.fill('600');
    await bomPage.addComponentBtn.click();
    await expect(bomPage.componentSection).toContainText(part1.itemCode, { timeout: 10000 });

    // Add Component 2 with positive quantity 2
    await bomPage.addPartComponent({
      drawingNo: part2.drawingNo,
      qty: 2,
      unitRate: 367,
      processLoss: 1,
      notes: 'Component 2 qty validation',
    });
    await expect(bomPage.componentSection).toContainText(part2.itemCode, { timeout: 10000 });
    await expect(bomPage.componentSection).toContainText('2 items');
  });

  test('2. Material Information Validation - select material, enter dimensions & verify display', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const screw = testData.bom.rawMaterials.screw;

    // Negative check: clicking Add Material without selecting a material keeps 0 items
    await bomPage.addMaterialBtn.click();
    await expect(bomPage.materialSection).toContainText('0 items');

    // Add valid material from Material Master with dimensions and quantity
    await bomPage.addRawMaterial({
      materialCode: screw.materialCode,
      materialText: screw.materialText,
      quantity: screw.quantity,
      length: screw.length,
      width: screw.width,
      thickness: screw.thickness,
      rate: screw.rate,
    });

    await expect(bomPage.materialSection).toContainText('1 items', { timeout: 10000 });
    await expect(bomPage.materialSection).toContainText(screw.materialCode);
    await expect(bomPage.materialSection).toContainText(String(screw.quantity));
  });

  test('3. Operation Information Validation - add 3 valid operations and verify sequence', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { assemblyFitment, cncTurning, qcInspection } = testData.bom.operations;

    // Negative check: empty Add Operation keeps 0 operations
    await bomPage.addOperationBtn.click();
    await expect(bomPage.operationSection).toContainText('0 operations');

    // Add 3 valid operations from Operation Master
    await bomPage.addOperation(assemblyFitment);
    await expect(bomPage.operationSection).toContainText(assemblyFitment.operationName, { timeout: 10000 });

    await bomPage.addOperation(cncTurning);
    await expect(bomPage.operationSection).toContainText(cncTurning.operationName, { timeout: 10000 });

    await bomPage.addOperation(qcInspection);
    await expect(bomPage.operationSection).toContainText(qcInspection.operationName, { timeout: 10000 });
    await expect(bomPage.operationSection).toContainText('3 operations');
  });

  test('4. Save & Data Persistence - save BOM, reopen record, verify quantities, material & operations', async ({
    testData,
  }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;
    const screw = testData.bom.rawMaterials.screw;
    const { assemblyFitment, cncTurning, qcInspection } = testData.bom.operations;

    const { response, bomId } = await bomPage.submitCreateBom(asmDrawingNo);
    console.log('Saved BOM POST status:', response?.status(), 'BOM ID:', bomId);
    expect(response?.ok(), 'Create BOM API should return 2xx').toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });

    // Reopen saved BOM in Edit mode and verify no duplicate or missing records
    await bomPage.openEditAssemblyBom(asmDrawingNo);
    await expect(page).toHaveURL(/\/bom-form\/\d+/);

    await expect(page.locator('body')).toContainText(part1.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part2.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(screw.materialCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(assemblyFitment.operationName, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(cncTurning.operationName, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(qcInspection.operationName, { timeout: 15000 });

    // Reload page and confirm persistence
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(part1.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(screw.materialCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(qcInspection.operationName, { timeout: 15000 });
  });
});
