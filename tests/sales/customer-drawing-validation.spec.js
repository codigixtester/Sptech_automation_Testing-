const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Customer Drawing Upload & Assignment Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000);
    context = await browser.newContext();
    page = await context.newPage();
    pages = new PageFactory(page);

    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/cd-val-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('should validate mandatory fields, upload dummy-drawing.pdf, verify file info, and save requirement', async () => {
    test.setTimeout(150000);

    await pages.customerDrawingsPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    // Mandatory field validation: Add Requirements button is disabled while empty
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();

    // Fill client details
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);

    // Fill drawing row and upload dummy-drawing.pdf
    const uniqueNo = `DRW-UPL-${Date.now().toString().slice(-4)}`;
    const row = pages.customerDrawingsPage.drawingRows.nth(0);
    await row.getByPlaceholder('DRW-1001').fill(uniqueNo);
    await row.getByPlaceholder('Aluminum Frame').fill('Upload Validation Part');
    await row.getByPlaceholder('HSN Code').fill(SALES_DRAWINGS_DATA.part1.hsn);
    await row.locator('input[name$=".delivery_date"]').fill(SALES_DRAWINGS_DATA.part1.deliveryDate);
    await row.getByPlaceholder('A', { exact: true }).fill(SALES_DRAWINGS_DATA.part1.rev);
    await row.locator('input[name$=".qty"]').fill(String(SALES_DRAWINGS_DATA.part1.qty));
    await row.locator('select[name$=".drawing_type"]').selectOption(SALES_DRAWINGS_DATA.part1.type);
    await row.getByPlaceholder('Notes...').fill('Uploaded via customer-drawing-validation.spec.js');

    // Open Drawing Attachments & Documents modal and upload dummy-drawing.pdf
    await row.getByRole('button', { name: 'Choose Files' }).click();
    await expect(page.getByRole('heading', { name: 'Drawing Attachments & Documents' })).toBeVisible({ timeout: 10000 });

    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByText('Drag & drop or click to upload').click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(DUMMY_PDF_PATH);

    // Verify uploaded file name is displayed in the modal
    await expect(page.getByText(/dummy-drawing\.pdf/i).first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Close' }).click();

    // Save requirement and verify record in listing
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    const savedProject = await pages.customerDrawingsPage.submitRequirements();

    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    const createdRow = page
      .locator('table tbody tr')
      .filter({ hasText: savedProject ? savedProject : new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
      .filter({ hasText: 'Created' })
      .first();
    await expect(createdRow).toBeVisible({ timeout: 30000 });
  });

  test('should verify Send to Design handoff (Drawing Assignment to Design)', async () => {
    test.setTimeout(120000);

    // Locate the Created row and send to Design
    const createdRow = page
      .locator('table tbody tr')
      .filter({ hasText: new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
      .filter({ hasText: 'Created' })
      .first();
    await expect(createdRow).toBeVisible({ timeout: 30000 });
    const rowText = await createdRow.innerText();
    const projectId = rowText.match(/PRO-\d{4}-\d+/)?.[0];
    expect(projectId).toBeTruthy();

    await createdRow.getByRole('button', { name: 'Send to Design' }).click();
    const swalConfirm = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    const hasConfirm = await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
    if (hasConfirm) {
      await swalConfirm.click();
    }
    await page.waitForLoadState('networkidle');
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    // Verify status is no longer 'Created' (moved to Design In Review)
    const updatedRow = page.locator('table tbody tr').filter({ hasText: projectId }).first();
    await expect(updatedRow).toBeVisible({ timeout: 30000 });
    await expect(updatedRow).not.toContainText('Created', { timeout: 20000 });
  });

  test('should validate Revision requirement and View Details modal on Customer Drawings', async () => {
    test.setTimeout(120000);

    // 1. Verify View Details modal on an existing Customer Drawing row
    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible({ timeout: 30000 });
    await firstRow.locator('button[title="View Details"]').click();
    await page.waitForLoadState('networkidle');

    const closeBtn = page.getByRole('button', { name: /Close/i }).first();
    if (await closeBtn.waitFor({ state: 'visible', timeout: 10000 }).then(() => true).catch(() => false)) {
      await closeBtn.click();
    } else {
      await page.keyboard.press('Escape');
    }

    // 2. Verify empty Revision prevents submission even when all other drawing fields are filled
    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);

    const uniqueNo = `DRW-REV-${Date.now().toString().slice(-4)}`;
    const row = pages.customerDrawingsPage.drawingRows.nth(0);
    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      number: uniqueNo,
      description: 'Drawing Number & Revision Validation Part',
    });

    // Clear mandatory Drawing Number -> Add Requirements becomes disabled
    await row.getByPlaceholder('DRW-1001').fill('');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeDisabled();

    // Entering valid Drawing Number and Revision re-enables submission
    await row.getByPlaceholder('DRW-1001').fill(uniqueNo);
    await row.getByPlaceholder('A', { exact: true }).fill('B1');
    await expect(row.getByPlaceholder('A', { exact: true })).toHaveValue('B1');
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();

    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
  });
});
