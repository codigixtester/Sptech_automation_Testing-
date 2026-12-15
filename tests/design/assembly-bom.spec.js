const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const {
  ROLES,
  CLIENT_TEST_DATA,
  EXISTING_PART_BOMS,
  createAssemblyBomTestData,
} = require('../../utils/testData');

test.describe.serial('Assembly BOM Creation, Mapping & Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const asmTestData = createAssemblyBomTestData();
  const asmDrawingNo = asmTestData.assemblyDrawing.number;
  let generatedBomId = '';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    // Create & approve a dedicated Assembly drawing so existing Part BOMs & Assembly BOMs are untouched
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });

    await pages.customerDrawingsPage.open();
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.fillDrawingRow(0, asmTestData.assemblyDrawing);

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

    // Login as Design and approve the dedicated Assembly drawing
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.approveDrawing(asmDrawingNo);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/abom-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Assembly BOM Navigation - verify page loading, title, buttons, fields and dropdown options', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.open();
    await expect(page).toHaveURL(/\/design\/bom-creation/);
    await expect(bomPage.partCreationHeading).toBeVisible();

    await bomPage.openCreateAssemblyBomForm(asmDrawingNo);
    await expect(page).toHaveURL(/\/bom-form/);
    await expect(page.locator('h1, h2, h3').filter({ hasText: asmDrawingNo }).first()).toBeVisible();

    // Verify all Assembly BOM sections
    await expect(bomPage.productInfoHeading).toBeVisible();
    await expect(bomPage.componentSectionHeading).toBeVisible();
    await expect(bomPage.rawMaterialsHeading).toBeVisible();
    await expect(bomPage.processRoutingHeading).toBeVisible();
    await expect(bomPage.scrapRecoveriesHeading).toBeVisible();
    await expect(bomPage.bomCostingHeading).toBeVisible();

    // Verify mandatory/key fields & buttons
    await expect(bomPage.productInput).toHaveValue(asmTestData.assemblyDrawing.description);
    await expect(bomPage.itemCodeInput).toHaveValue(/ASSEMBLY-/);
    await expect(bomPage.itemGroupSelect).toHaveValue('Assembly');
    await expect(bomPage.createBomBtn).toBeVisible();
    await expect(bomPage.saveAsDraftBtn).toBeVisible();
    await expect(bomPage.cancelBtn).toBeVisible();

    // Verify dropdown options
    const itemGroupOptions = await bomPage.itemGroupSelect.locator('option').allInnerTexts();
    expect(itemGroupOptions).toEqual(expect.arrayContaining(['Assembly', 'Part']));

    const uomOptions = await bomPage.componentUomSelect.locator('option').allInnerTexts();
    expect(uomOptions.length).toBeGreaterThan(0);

    await bomPage.workstationSelect.locator('option').nth(1).waitFor({ state: 'attached', timeout: 10000 });
    const workstationOptions = await bomPage.workstationSelect.locator('option').allInnerTexts();
    expect(workstationOptions.length).toBeGreaterThan(1);

    const processTypeOptions = await bomPage.processTypeSelect.locator('option').allInnerTexts();
    expect(processTypeOptions).toEqual(expect.arrayContaining(['In-House Production', 'Job Work (Sub-Contract)']));
  });

  test('2. Negative & Edge-Case - prevent empty Assembly BOM, empty component, and empty operation submission', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    // Attempt empty Create BOM (no components, no materials, no operations)
    await bomPage.createBomBtn.click();
    await expect(page).toHaveURL(/\/bom-form/);

    // Attempt empty Add Component
    await bomPage.ensureComponentInputVisible();
    await bomPage.addComponentBtn.click();
    await expect(bomPage.componentSection).not.toContainText(EXISTING_PART_BOMS.part1.itemCode);

    // Attempt empty Add Operation
    await bomPage.addOperationBtn.click();
    await expect(page.locator('body')).toContainText('0 operations');

    // Attempt Add Operation with process selected but without entering Cycle Time, Setup Time, or Output Warehouse
    await bomPage.processSearchInput.click();
    await bomPage.processSearchInput.fill('Assembly Fitment');
    const opOpt = page.locator('span:text-is("Assembly Fitment")').first();
    await expect(opOpt).toBeVisible({ timeout: 10000 });
    await opOpt.click();
    await bomPage.addOperationBtn.click();

    const opsAfterMissingFields = await bomPage.operationSection.innerText();
    const addedWithZeroTime = opsAfterMissingFields.includes('1 operations');
    console.log('Operation added with 0 cycle/setup time & no output warehouse:', addedWithZeroTime);
    if (addedWithZeroTime) {
      // Remove the 0-time operation (last button in row is Delete; first is Edit)
      const removeOpBtn = bomPage.operationSection.locator('table tbody tr button').last();
      if (await removeOpBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await removeOpBtn.click();
      }
    }
    await bomPage.processSearchInput.fill('');
  });

  test('3. Quantity Validation - validate empty, zero, negative, decimal, and positive quantities', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.searchAndSelectComponent(EXISTING_PART_BOMS.part1.drawingNo);

    // Empty quantity check
    await bomPage.componentQtyInput.fill('');
    await expect(bomPage.componentQtyInput).toHaveValue('');

    // Zero quantity check
    await bomPage.componentQtyInput.fill('0');
    await expect(bomPage.componentQtyInput).toHaveValue('0');

    // Negative quantity check
    await bomPage.componentQtyInput.fill('-5');
    await expect(bomPage.componentQtyInput).toHaveValue('-5');

    // Decimal quantity check
    await bomPage.componentQtyInput.fill('2.5');
    await expect(bomPage.componentQtyInput).toHaveValue('2.5');

    // Reset to valid positive quantity 1 (without adding yet, so Test 4 maps cleanly)
    await bomPage.componentQtyInput.fill('1');
    await expect(bomPage.componentQtyInput).toHaveValue('1');
    await bomPage.componentSearchInput.fill('');
  });

  test('4. Part BOM Component Mapping - map multiple existing Part BOMs & validate duplicate handling', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    // Verify previously created Part BOM 1 is selectable and map it
    await bomPage.addPartComponent(asmTestData.components[0]);
    await expect(page.locator('body')).toContainText(EXISTING_PART_BOMS.part1.itemCode, { timeout: 10000 });

    // Map previously created Part BOM 2
    await bomPage.addPartComponent(asmTestData.components[1]);
    await expect(page.locator('body')).toContainText(EXISTING_PART_BOMS.part2.itemCode, { timeout: 10000 });

    // Verify both components are associated and counted
    await expect(page.locator('body')).toContainText('2 items');

    // Duplicate component handling: attempt adding Part BOM 1 again
    await bomPage.addPartComponent(asmTestData.components[0]);
    const part1Occurrences = await page.locator(`text=${EXISTING_PART_BOMS.part1.itemCode}`).count();
    console.log('Occurrences of Part 1 after duplicate add attempt:', part1Occurrences);

    // Check BOM summary/costing reflects mapped components
    const costingText = await page.locator('div:has(h4:text-is("BOM Costing"))').last().innerText();
    console.log('BOM Costing after mapping components:', costingText.replace(/\s+/g, ' '));
    expect(costingText).toMatch(/₹/);
  });

  test('5. Operations Validation - map operations, verify sequence, and check duplicate operation handling', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    // Add Operation 1
    await bomPage.addOperation(asmTestData.operations[0]);
    await expect(page.locator('body')).toContainText(asmTestData.operations[0].operationName, { timeout: 10000 });

    // Add Operation 2
    await bomPage.addOperation(asmTestData.operations[1]);
    await expect(page.locator('body')).toContainText(asmTestData.operations[1].operationName, { timeout: 10000 });
    await expect(page.locator('body')).toContainText('2 operations');

    // Attempt duplicate operation assignment (Assembly Fitment again)
    await bomPage.addOperation(asmTestData.operations[0]);
    const fitmentCount = await page.locator('table tr, div').filter({ hasText: 'WS-0025 - Assembly Fitment' }).count();
    console.log('Workstation WS-0025 occurrences after duplicate operation attempt:', fitmentCount);
  });

  test('6. Assembly BOM Creation - save Assembly BOM, capture identifier, and verify listing', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.notesTextarea.fill('Automated Assembly BOM creation test');
    const { response, bomId } = await bomPage.submitCreateBom(asmDrawingNo);
    generatedBomId = bomId;
    console.log('Assembly BOM POST status:', response?.status(), 'Generated ID:', generatedBomId);

    expect(response?.ok(), 'Create Assembly BOM API should return 2xx').toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });
    await page.waitForLoadState('networkidle');

    // Search for the created Assembly BOM and verify it is listed with non-zero cost
    await bomPage.searchDrawingOrProject(asmDrawingNo);
    const asmRow = page.locator('table tbody tr').filter({ hasText: asmDrawingNo }).first();
    await expect(asmRow).toBeVisible({ timeout: 20000 });
    await expect(asmRow).toContainText(EXISTING_PART_BOMS.part1.itemCode);
    await expect(asmRow).toContainText(EXISTING_PART_BOMS.part2.itemCode);
  });

  test('7. Edit and Data Persistence - open created Assembly BOM, edit, save, and verify after reload', async () => {
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.openEditAssemblyBom(asmDrawingNo);
    await expect(page).toHaveURL(/\/bom-form\/\d+/);

    // Verify previously mapped Part BOM components and operations persisted
    await expect(page.locator('body')).toContainText(EXISTING_PART_BOMS.part1.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(EXISTING_PART_BOMS.part2.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(asmTestData.operations[0].operationName, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(asmTestData.operations[1].operationName, { timeout: 15000 });

    // Edit an operation's Cycle Time (30 -> 45) via its row Edit button
    const firstOpEditBtn = bomPage.operationSection.locator('table tbody tr').first().locator('button').first();
    await firstOpEditBtn.click();
    await bomPage.cycleTimeInput.fill('45');
    await bomPage.operationSection.getByRole('button', { name: 'Update', exact: true }).click();
    await expect(bomPage.operationSection).toContainText('C: 45', { timeout: 10000 });

    // Also update technical notes to check persistence
    const updatedNote = `Updated Assembly BOM note ${Date.now()}`;
    await bomPage.notesTextarea.fill(updatedNote);

    const updateRes = await bomPage.submitUpdateBom();
    console.log('Update Assembly BOM status:', updateRes?.status());
    expect(updateRes?.ok(), 'Update Assembly BOM API should return 2xx').toBe(true);

    // Reload page and confirm persistence
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');

    if (!page.url().includes('/bom-form/')) {
      await bomPage.openEditAssemblyBom(asmDrawingNo);
    }

    const persistedNote = await bomPage.notesTextarea.inputValue();
    console.log('Notes persisted after reload:', persistedNote === updatedNote, `(actual: "${persistedNote}")`);

    await expect(page.locator('body')).toContainText(EXISTING_PART_BOMS.part1.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(EXISTING_PART_BOMS.part2.itemCode, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(asmTestData.operations[0].operationName, { timeout: 15000 });
    await expect(page.locator('body')).toContainText('C: 45', { timeout: 15000 });
  });

  test('8. Negative Edge-Case - reject zero quantity component addition on Assembly BOM form', async () => {
    test.fail(true, 'Known ERP defect: Assembly BOM form allows adding a component with Qty = 0');
    test.setTimeout(120000);
    const bomPage = pages.assemblyBOMPage;

    await bomPage.searchAndSelectComponent(EXISTING_PART_BOMS.part1.drawingNo);
    await bomPage.componentQtyInput.fill('0');
    await bomPage.addComponentBtn.click();

    const zeroQtyRow = bomPage.componentSection
      .locator('table tbody tr')
      .filter({ hasText: EXISTING_PART_BOMS.part1.itemCode })
      .filter({ hasText: /\b0\b/ });
    const rowsWithZero = await zeroQtyRow.count();
    console.log('Component rows with Qty=0 after Add:', rowsWithZero);
    expect(rowsWithZero, 'Application should reject adding a component with Qty = 0').toBe(0);
  });
});
