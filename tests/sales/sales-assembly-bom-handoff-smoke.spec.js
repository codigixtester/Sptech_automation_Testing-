const { test, expect } = require('../../fixtures/testFixture');
const { PageFactory } = require('../../pages/PageFactory');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');
const { CLIENT_TEST_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Sales Assembly BOM Handoff & Smoke Suite', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const asmDrawingNo = `DRW-SHOF-${uniqueSuffix}`;
  const asmDescription = `Sales Handoff Assembly ${uniqueSuffix}`;
  const poNumber = `PO-SHOF-${uniqueSuffix}`;
  let projectCode = '';
  const pageErrors = [];

  test.beforeAll(async ({ browser, testData }) => {
    test.setTimeout(240000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    page.on('pageerror', (err) => pageErrors.push(err.message));
    pages = new PageFactory(page);

    // Prepare & hand off an approved Assembly BOM from Design -> Sales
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
      notes: 'Assembly BOM handoff to Sales smoke',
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
    if (!projectCode) {
      const rowText = await createdRow.innerText();
      projectCode = rowText.match(/PRO-\d{4}-\d+/)?.[0] || '';
    }
    await createdRow.getByRole('button', { name: 'Send to Design' }).click();

    const swalConfirm = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    if (await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) {
      await swalConfirm.click();
    }
    await page.waitForLoadState('networkidle');
    await pages.customerDrawingsPage.logout();

    // Design: Approve drawing, create Assembly BOM using existing Part BOMs, and Send for Approval
    await AuthHelper.loginAsRole(pages, ROLES.DESIGN, /\/design\/dashboard/);
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.approveDrawing(asmDrawingNo);

    const bomPage = pages.assemblyBOMPage;
    await bomPage.open();
    await bomPage.openCreateAssemblyBomForm(asmDrawingNo);
    const { part1, part2 } = testData.bom.existingPartBoms;
    await bomPage.addPartComponent({ drawingNo: part1.drawingNo, qty: 2, unitRate: 600 });
    await bomPage.addPartComponent({ drawingNo: part2.drawingNo, qty: 3, unitRate: 367 });
    await bomPage.addOperation(testData.bom.operations.assemblyFitment);

    const { response } = await bomPage.submitCreateBom(asmDrawingNo);
    expect(response?.ok()).toBe(true);
    await expect(page).toHaveURL(/\/design\/bom-creation/, { timeout: 30000 });

    await pages.partDetailsPage.sendProjectForApproval(asmDrawingNo);
    await pages.partDetailsPage.logout();
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/sales-handoff-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Verify successful Sales login', async () => {
    test.setTimeout(60000);
    await AuthHelper.loginAsRole(pages, ROLES.SALES, /\/sales\/dashboard/);
    await expect(page).toHaveURL(/\/sales\/dashboard/);
    await expect(page.getByText('Sales Manager').first()).toBeVisible();
  });

  test('2. Verify Sales Quotations navigation and page loading', async () => {
    test.setTimeout(60000);
    await pages.salesQuotationsPage.open();
    await expect(page).toHaveURL(/\/sales\/client-quotations/);
    await expect(pages.salesQuotationsPage.quotationsTable).toBeVisible();
    await expect(pages.salesQuotationsPage.searchInput).toBeVisible();
  });

  test('3. Verify handed-off Assembly BOM availability in Sales Quotations', async () => {
    test.setTimeout(60000);
    const searchQuery = projectCode || asmDrawingNo;
    await pages.salesQuotationsPage.search(searchQuery);
    const bomRow = page.locator('table tbody tr').filter({ hasText: searchQuery }).first();
    await expect(bomRow).toBeVisible({ timeout: 20000 });
    await expect(bomRow).toContainText(/ASSY/i);
    await expect(bomRow).toContainText(/₹[1-9]/);
  });

  test('4. Verify Assembly BOM selection, details and Quotation approval', async ({ testData }) => {
    test.setTimeout(120000);
    const { part1, part2 } = testData.bom.existingPartBoms;
    const searchQuery = projectCode || asmDrawingNo;
    const targetRow = page.locator('table tbody tr').filter({ hasText: searchQuery }).first();
    await targetRow.locator('td').first().locator('button').click();

    await expect(page.locator('body')).toContainText(asmDrawingNo, { timeout: 10000 });
    await expect(page.locator('body')).toContainText(asmDescription, { timeout: 10000 });
    await expect(page.locator('body')).toContainText('1NOS');

    const rowCreateBtn = page.getByRole('button', { name: 'Create Quotation' }).first();
    await expect(rowCreateBtn).toBeVisible({ timeout: 10000 });
    await rowCreateBtn.click();

    await expect(page).toHaveURL(/\/sales\/quotation-form/, { timeout: 20000 });
    await expect(page.locator('body')).toContainText(asmDescription, { timeout: 15000 });
    await expect(page.locator('body')).toContainText(part1.drawingNo);
    await expect(page.locator('body')).toContainText(part2.drawingNo);

    const submitQuotationBtn = page.getByRole('button', { name: 'Create Quotation' });
    await submitQuotationBtn.click();

    const approveV1Btn = page.getByRole('button', { name: 'Approve V1' });
    await approveV1Btn.waitFor({ state: 'visible', timeout: 20000 });
    await approveV1Btn.click();

    const yesApproveBtn = page.getByRole('button', { name: 'Yes, Approve' });
    await yesApproveBtn.waitFor({ state: 'visible', timeout: 10000 });
    await yesApproveBtn.click();
    await page.waitForLoadState('networkidle');
  });

  test('5. Verify Customer PO mandatory field validation & Customer + Assembly BOM selection', async () => {
    test.setTimeout(120000);
    await pages.customerPOPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-po/);

    await pages.customerPOPage.newPoBtn.click();
    await expect(page).toHaveURL(/\/sales\/customer-po\/new-po/, { timeout: 15000 });

    // Negative check: submit without mandatory customer, PO number, drawing or PDF
    await pages.customerPOPage.confirmCreatePoBtn.click();
    await expect(page).toHaveURL(/\/sales\/customer-po\/new-po/);

    // Select Customer and enter PO Number
    const modal = page
      .locator('div:has(h2:text-is("New Customer Purchase Order")):has(button:text-is("Confirm & Create PO"))')
      .last();
    await pages.customerPOPage.customerSearchInput.click();
    await pages.customerPOPage.customerSearchInput.fill(CLIENT_TEST_DATA.clientName);
    await modal.getByText(new RegExp(CLIENT_TEST_DATA.clientName, 'i')).last().click();
    await pages.customerPOPage.poNumberInput.fill(poNumber);

    // Search & select handed-off Assembly BOM
    await pages.customerPOPage.drawingSearchInput.click();
    await pages.customerPOPage.drawingSearchInput.fill(asmDrawingNo);
    const drawingOpt = page.getByText(new RegExp(asmDrawingNo)).first();
    await drawingOpt.waitFor({ state: 'visible', timeout: 15000 });
    await drawingOpt.click();

    await expect(pages.customerPOPage.itemDescriptionInput).toBeVisible({ timeout: 10000 });
  });

  test('6. Verify Sales PO save, saved record details & no unexpected page errors', async () => {
    test.setTimeout(120000);
    const modal = page
      .locator('div:has(h2:text-is("New Customer Purchase Order")):has(button:text-is("Confirm & Create PO"))')
      .last();

    if (!(await pages.customerPOPage.itemDescriptionInput.inputValue())) {
      await pages.customerPOPage.itemDescriptionInput.fill(asmDescription);
    }
    const lineRow = modal.locator('table tbody tr').first();
    const qtyInput = lineRow.locator('input[type="number"]').first();
    if (!(await qtyInput.inputValue())) {
      await qtyInput.fill('1');
    }
    const rateInput = lineRow.locator('input[type="number"]').nth(1);
    if (!(await rateInput.inputValue())) {
      await rateInput.fill('2500');
    }

    await modal.locator('input[type="file"][accept=".pdf,.png,.jpg,.jpeg"]').setInputFiles(DUMMY_PDF_PATH);
    await pages.customerPOPage.confirmCreatePoBtn.click();
    await expect(page).toHaveURL(/\/sales\/customer-po\/?$/, { timeout: 30000 });
    await page.waitForLoadState('networkidle');

    // Verify saved PO appears in table and persists after reload
    await expect(page.locator('table')).toContainText(poNumber, { timeout: 30000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('table')).toContainText(poNumber, { timeout: 30000 });

    expect(pageErrors, `Unexpected runtime page errors: ${pageErrors.join('; ')}`).toEqual([]);
  });
});
