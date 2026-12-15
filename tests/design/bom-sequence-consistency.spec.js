const { test, expect } = require('../../fixtures/testFixture');
const { PageFactory } = require('../../pages/PageFactory');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');
const { CLIENT_TEST_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Complete BOM Creation Sequence & Part-to-Assembly Data Consistency', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const part1DrawingNo = `DRW-SEQP1-${uniqueSuffix}`;
  const part2DrawingNo = `DRW-SEQP2-${uniqueSuffix}`;
  const asmDrawingNo = `DRW-SEQASM-${uniqueSuffix}`;

  const part1Name = `Seq Part Profile 1 ${uniqueSuffix}`;
  const part2Name = `Seq Part Profile 2 ${uniqueSuffix}`;
  const asmName = `Seq Assembly Frame ${uniqueSuffix}`;

  let part1ItemCode = '';
  let part2ItemCode = '';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    // Create 2 Part drawings + 1 Assembly drawing in Sales, send to Design, and approve all 3
    await AuthHelper.loginAsRole(pages, ROLES.SALES, /\/sales\/dashboard/);
    await pages.customerDrawingsPage.open();
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);

    await pages.customerDrawingsPage.addDrawingBtn.click();
    await pages.customerDrawingsPage.addDrawingBtn.click();

    await pages.customerDrawingsPage.fillDrawingRow(0, {
      number: part1DrawingNo,
      description: part1Name,
      hsn: '7604',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 2,
      filePath: DUMMY_PDF_PATH,
      type: 'Part',
      notes: 'Sequence Part 1',
    });
    await pages.customerDrawingsPage.fillDrawingRow(1, {
      number: part2DrawingNo,
      description: part2Name,
      hsn: '7604',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 3,
      filePath: DUMMY_PDF_PATH,
      type: 'Part',
      notes: 'Sequence Part 2',
    });
    await pages.customerDrawingsPage.fillDrawingRow(2, {
      number: asmDrawingNo,
      description: asmName,
      hsn: '7610',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 1,
      filePath: DUMMY_PDF_PATH,
      type: 'Assembly',
      notes: 'Sequence Assembly',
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
    for (const drawingNo of [part1DrawingNo, part2DrawingNo, asmDrawingNo]) {
      await pages.drawingMasterPage.approveDrawing(drawingNo);
    }
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/seq-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Part BOM Sequence - create Part 1 & Part 2 BOMs with materials, dimensions & operations', async ({
    testData,
  }) => {
    test.setTimeout(180000);
    const bomPage = pages.assemblyBOMPage;
    const { screw, nut } = testData.bom.rawMaterials;
    const { cncTurning, vmc } = testData.bom.operations;

    await pages.partDetailsPage.open();
    await pages.partDetailsPage.searchPartDetails(part1DrawingNo);
    await page.locator(`a[href*="${part1DrawingNo}"]`).first().click();
    await page.waitForURL(/\/bom-form/, { timeout: 20000 });

    // Negative check: empty Create BOM stays on /bom-form
    await bomPage.createBomBtn.click();
    await expect(page).toHaveURL(/\/bom-form/);

    await expect(bomPage.itemCodeInput).toHaveValue(/^PART-/, { timeout: 15000 });
    part1ItemCode = await bomPage.itemCodeInput.inputValue();

    await pages.partDetailsPage.addMaterialToBom(screw);
    await pages.partDetailsPage.addOperationToBom(cncTurning);
    await pages.partDetailsPage.addOperationToBom(vmc);

    const { response: p1Res } = await bomPage.submitCreateBom(part1DrawingNo);
    expect(p1Res?.ok()).toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });

    // Create Part 2 BOM
    await pages.partDetailsPage.searchPartDetails(part2DrawingNo);
    await page.locator(`a[href*="${part2DrawingNo}"]`).first().click();
    await page.waitForURL(/\/bom-form/, { timeout: 20000 });

    await expect(bomPage.itemCodeInput).toHaveValue(/^PART-/, { timeout: 15000 });
    part2ItemCode = await bomPage.itemCodeInput.inputValue();

    await pages.partDetailsPage.addMaterialToBom(nut);
    await pages.partDetailsPage.addOperationToBom(cncTurning);
    await pages.partDetailsPage.addOperationToBom(vmc);

    const { response: p2Res } = await bomPage.submitCreateBom(part2DrawingNo);
    expect(p2Res?.ok()).toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });
    console.log('Created Part BOM Item Codes:', part1ItemCode, part2ItemCode);
  });

  test('2. Assembly BOM Sequence - map newly created Part BOMs & save Assembly BOM', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { assemblyFitment } = testData.bom.operations;

    await bomPage.openCreateAssemblyBomForm(asmDrawingNo);

    // Negative check: empty Add Component does not add any row
    await bomPage.ensureComponentInputVisible();
    await bomPage.addComponentBtn.click();
    await expect(bomPage.componentSection).toContainText('0 items');

    // Map newly created Part BOM 1 and Part BOM 2
    await bomPage.addPartComponent({ drawingNo: part1DrawingNo, qty: 2, unitRate: 500 });
    await expect(bomPage.componentSection).toContainText(part1ItemCode, { timeout: 10000 });

    await bomPage.addPartComponent({ drawingNo: part2DrawingNo, qty: 3, unitRate: 400 });
    await expect(bomPage.componentSection).toContainText(part2ItemCode, { timeout: 10000 });
    await expect(bomPage.componentSection).toContainText('2 items');

    await bomPage.addOperation(assemblyFitment);
    await expect(bomPage.operationSection).toContainText('1 operations', { timeout: 10000 });

    const { response: asmRes } = await bomPage.submitCreateBom(asmDrawingNo);
    expect(asmRes?.ok()).toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });
  });

  test('3. Data Consistency & Persistence - compare source Part BOMs with Assembly BOM & verify after reload', async ({
    testData,
  }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { screw } = testData.bom.rawMaterials;
    const { cncTurning, vmc, assemblyFitment } = testData.bom.operations;

    // 1. Reopen saved Assembly BOM, reload, and verify mapped Part BOMs match source Item Codes & Names
    await bomPage.openEditAssemblyBom(asmDrawingNo);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');

    await expect(bomPage.productInput).toHaveValue(asmName, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part1ItemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part1Name);
    await expect(page.locator('body')).toContainText(part2ItemCode);
    await expect(page.locator('body')).toContainText(part2Name);
    await expect(page.locator('body')).toContainText(assemblyFitment.operationName);

    // 2. Reopen saved Part 1 BOM, reload, and verify source material & operations remain consistent
    await bomPage.open();
    await bomPage.searchDrawingOrProject(part1DrawingNo);
    const part1EditLink = page.locator('table tbody tr a[href^="/bom-form/"]:not([href*="view=true"])').first();
    await part1EditLink.waitFor({ state: 'visible', timeout: 20000 });
    await part1EditLink.click();
    await page.waitForURL(/\/bom-form\/\d+/, { timeout: 20000 });
    await bomPage.productInfoHeading.waitFor({ state: 'visible', timeout: 20000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');

    await expect(bomPage.itemCodeInput).toHaveValue(part1ItemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(screw.materialCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(cncTurning.operationName);
    await expect(page.locator('body')).toContainText(vmc.operationName);
  });
});
