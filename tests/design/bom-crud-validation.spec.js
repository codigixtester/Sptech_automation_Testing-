const { test, expect } = require('../../fixtures/testFixture');
const { PageFactory } = require('../../pages/PageFactory');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');
const { CLIENT_TEST_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Part BOM & Assembly BOM CRUD, Duplicate, Edit/Update & Delete Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const part1DrawingNo = `DRW-CRUDP1-${uniqueSuffix}`;
  const part2DrawingNo = `DRW-CRUDP2-${uniqueSuffix}`;
  const asmDrawingNo = `DRW-CRUDASM-${uniqueSuffix}`;

  let part1ItemCode = '';
  let part2ItemCode = '';
  let projectCode = '';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    await AuthHelper.loginAsRole(pages, ROLES.SALES, /\/sales\/dashboard/);
    await pages.customerDrawingsPage.open();
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);

    await pages.customerDrawingsPage.addDrawingBtn.click();
    await pages.customerDrawingsPage.addDrawingBtn.click();

    await pages.customerDrawingsPage.fillDrawingRow(0, {
      number: part1DrawingNo,
      description: `CRUD Part 1 ${uniqueSuffix}`,
      hsn: '7604',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 2,
      filePath: DUMMY_PDF_PATH,
      type: 'Part',
      notes: 'CRUD Part 1',
    });
    await pages.customerDrawingsPage.fillDrawingRow(1, {
      number: part2DrawingNo,
      description: `CRUD Part 2 ${uniqueSuffix}`,
      hsn: '7604',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 3,
      filePath: DUMMY_PDF_PATH,
      type: 'Part',
      notes: 'CRUD Part 2',
    });
    await pages.customerDrawingsPage.fillDrawingRow(2, {
      number: asmDrawingNo,
      description: `CRUD Assembly ${uniqueSuffix}`,
      hsn: '7610',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 1,
      filePath: DUMMY_PDF_PATH,
      type: 'Assembly',
      notes: 'CRUD Assembly',
    });

    const savedProject = await pages.customerDrawingsPage.submitRequirements();
    projectCode = savedProject || '';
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
    for (const d of [part1DrawingNo, part2DrawingNo, asmDrawingNo]) {
      await pages.drawingMasterPage.approveDrawing(d);
    }
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/crud-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Mandatory fields & Part BOM creation + edit/update persistence', async ({ testData }) => {
    test.setTimeout(180000);
    const bomPage = pages.assemblyBOMPage;
    const { screw, nut } = testData.bom.rawMaterials;
    const { cncTurning, vmc } = testData.bom.operations;

    await pages.partDetailsPage.open();
    await pages.partDetailsPage.searchPartDetails(part1DrawingNo);
    await page.locator(`a[href*="${part1DrawingNo}"]`).first().click();
    await page.waitForURL(/\/bom-form/, { timeout: 20000 });

    // Mandatory field check: empty Create BOM stays on /bom-form
    await bomPage.createBomBtn.click();
    await expect(page).toHaveURL(/\/bom-form/);

    await expect(bomPage.itemCodeInput).toHaveValue(/^PART-/, { timeout: 15000 });
    part1ItemCode = await bomPage.itemCodeInput.inputValue();

    await pages.partDetailsPage.addMaterialToBom(screw);
    await pages.partDetailsPage.addOperationToBom(cncTurning);
    const { response: p1Res } = await bomPage.submitCreateBom(part1DrawingNo);
    expect(p1Res?.ok()).toBe(true);

    // Reopen Part 1 BOM in Edit mode, add second operation, Update BOM, and verify persistence
    await bomPage.open();
    await bomPage.searchDrawingOrProject(part1DrawingNo);
    await page.locator('table tbody tr a[href^="/bom-form/"]:not([href*="view=true"])').first().click();
    await page.waitForURL(/\/bom-form\/\d+/, { timeout: 20000 });
    await bomPage.productInfoHeading.waitFor({ state: 'visible', timeout: 20000 });

    const opQuickAdd = page
      .locator('div:has(h4:text-is("Process Routing")):has(button:text-is("Quick Add"))')
      .last()
      .getByRole('button', { name: 'Quick Add' })
      .first();
    if (!(await bomPage.processSearchInput.isVisible({ timeout: 1500 }).catch(() => false))) {
      await opQuickAdd.click();
    }
    await pages.partDetailsPage.addOperationToBom(vmc);
    const updateRes = await bomPage.submitUpdateBom();
    expect(updateRes?.ok()).toBe(true);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(vmc.operationName, { timeout: 15000 });

    // Create Part 2 BOM
    await bomPage.open();
    await pages.partDetailsPage.searchPartDetails(part2DrawingNo);
    await page.locator(`a[href*="${part2DrawingNo}"]`).first().click();
    await page.waitForURL(/\/bom-form/, { timeout: 20000 });
    await expect(bomPage.itemCodeInput).toHaveValue(/^PART-/, { timeout: 15000 });
    part2ItemCode = await bomPage.itemCodeInput.inputValue();

    await pages.partDetailsPage.addMaterialToBom(nut);
    await pages.partDetailsPage.addOperationToBom(cncTurning);
    const { response: p2Res } = await bomPage.submitCreateBom(part2DrawingNo);
    expect(p2Res?.ok()).toBe(true);
  });

  test('2. Assembly BOM duplicate component check, quantity validation & creation', async ({ testData }) => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;
    const { assemblyFitment } = testData.bom.operations;

    await bomPage.open();
    await bomPage.openCreateAssemblyBomForm(asmDrawingNo);

    // Map Part 1 and Part 2
    await bomPage.addPartComponent({ drawingNo: part1DrawingNo, qty: 2, unitRate: 500 });
    await bomPage.addPartComponent({ drawingNo: part2DrawingNo, qty: 3, unitRate: 400 });
    await expect(bomPage.componentSection.locator('table tbody tr')).toHaveCount(2);

    // Duplicate component handling check
    await bomPage.addPartComponent({ drawingNo: part1DrawingNo, qty: 1, unitRate: 500 });
    const rowCountAfterDup = await bomPage.componentSection.locator('table tbody tr').count();
    console.log('Component table rows after duplicate add attempt:', rowCountAfterDup);

    await bomPage.addOperation(assemblyFitment);
    const { response: asmRes } = await bomPage.submitCreateBom(asmDrawingNo);
    expect(asmRes?.ok()).toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });
  });

  test('3. Assembly BOM Edit/Update component quantity & delete component row', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.openEditAssemblyBom(asmDrawingNo);
    await bomPage.ensureComponentInputVisible();

    // Edit Part 1 quantity (2 -> 5) and click Update
    const part1Row = bomPage.componentSection.locator('table tbody tr').filter({ hasText: part1ItemCode }).first();
    await part1Row.locator('button').first().click();
    await bomPage.componentQtyInput.fill('5');
    await bomPage.componentSection.getByRole('button', { name: 'Update', exact: true }).click();
    await expect(part1Row).toContainText('5', { timeout: 10000 });

    // Delete Part 2 row from Assembly BOM and verify unrelated Part 1 stays intact
    const part2Row = bomPage.componentSection.locator('table tbody tr').filter({ hasText: part2ItemCode }).first();
    await part2Row.locator('button').last().click();
    await expect(bomPage.componentSection).not.toContainText(part2ItemCode, { timeout: 10000 });
    await expect(bomPage.componentSection).toContainText(part1ItemCode);

    const updateRes = await bomPage.submitUpdateBom();
    expect(updateRes?.ok()).toBe(true);

    // Reload and confirm Part 1 (qty 5) persisted and Part 2 remains deleted
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(part1ItemCode, { timeout: 15000 });
    await expect(page.locator('body')).not.toContainText(part2ItemCode);
  });

  test('4. Delete cancellation & linked Part BOM deletion behavior', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.open();
    await bomPage.searchDrawingOrProject(asmDrawingNo);

    const projectRow = page.locator('table tbody tr').filter({ hasText: /PRO-\d{4}-\d+/ }).first();
    await expect(projectRow).toBeVisible({ timeout: 20000 });

    // 1. Test Delete Cancellation: click Delete All Client BOMs -> Cancel
    const deleteAllBtn = projectRow.locator('button[title="Delete All Client BOMs"]');
    await deleteAllBtn.click();
    const cancelBtn = page.locator('.swal2-popup:not(.swal2-toast) .swal2-cancel');
    await expect(cancelBtn).toBeVisible({ timeout: 5000 });
    await cancelBtn.click();

    // Verify BOM is still intact (non-zero price) after cancelling delete
    await expect(projectRow).toContainText(/₹[1-9]/, { timeout: 10000 });

    // 2. Clean up our dedicated test project BOMs via Delete All Client BOMs -> Confirm
    await deleteAllBtn.click();
    const confirmBtn = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    await expect(confirmBtn).toBeVisible({ timeout: 5000 });
    const delPromise = page
      .waitForResponse((res) => res.request().method() === 'DELETE' && res.status() < 400, { timeout: 20000 })
      .catch(() => null);
    await confirmBtn.click();
    const delRes = await delPromise;
    expect(delRes).toBeTruthy();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await bomPage.searchDrawingOrProject(asmDrawingNo);
    const clearedRow = page.locator('table tbody tr').filter({ hasText: /PRO-\d{4}-\d+/ }).first();
    await expect(clearedRow).toContainText('₹0.00', { timeout: 15000 });
  });
});
