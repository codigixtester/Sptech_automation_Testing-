const { test, expect } = require('@playwright/test');
const fs = require('fs');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, SALES_DRAWINGS_DATA, DUMMY_PDF_PATH } = require('../../utils/testData');

test.describe.serial('Drawing Upload, File Handling & Document Preview Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const uploadDrawingNo = `DRW-DOC-${uniqueSuffix}`;
  let createdProjectId = null;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });
    await pages.customerDrawingsPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/dm-upload-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Upload field attributes, supported formats (PDF + PNG), and multiple file upload', async () => {
    test.setTimeout(120000);

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    const row = pages.customerDrawingsPage.drawingRows.nth(0);
    await row.getByRole('button', { name: 'Choose Files' }).click();
    await expect(page.getByRole('heading', { name: 'Drawing Attachments & Documents' })).toBeVisible({ timeout: 10000 });

    const fileInput = page.locator('input[type="file"]').first();
    const acceptAttr = await fileInput.getAttribute('accept');
    const isMultiple = await fileInput.evaluate((el) => el.multiple);

    expect(acceptAttr).toContain('.pdf');
    expect(acceptAttr).toContain('.jpg');
    expect(acceptAttr).toContain('.png');
    expect(isMultiple).toBe(true);

    // Upload PDF + PNG simultaneously via setInputFiles
    const pdfBuffer = fs.readFileSync(DUMMY_PDF_PATH);
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );

    await fileInput.setInputFiles([
      { name: 'dummy-drawing.pdf', mimeType: 'application/pdf', buffer: pdfBuffer },
      { name: 'test-drawing-image.png', mimeType: 'image/png', buffer: pngBuffer },
    ]);

    await expect(page.getByText(/dummy-drawing\.pdf/i).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/test-drawing-image\.png/i).first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('button[title="Preview staged file"]').first()).toBeVisible();
    await expect(page.locator('button[title="Remove staged file"]').first()).toBeVisible();
  });

  test('2. File handling - spaces/special characters in filename and Remove staged file', async () => {
    test.setTimeout(90000);

    const fileInput = page.locator('input[type="file"]').first();
    const pdfBuffer = fs.readFileSync(DUMMY_PDF_PATH);
    const specialName = 'drawing (rev A) #1.pdf';

    await fileInput.setInputFiles({ name: specialName, mimeType: 'application/pdf', buffer: pdfBuffer });
    await expect(page.getByText(specialName).first()).toBeVisible({ timeout: 10000 });

    // Remove staged files and verify removal
    const removeBtns = page.locator('button[title="Remove staged file"]');
    while ((await removeBtns.count()) > 0) {
      await removeBtns.first().click();
    }
    await expect(page.getByText(specialName)).toHaveCount(0);
    await expect(page.getByText(/dummy-drawing\.pdf/i)).toHaveCount(0);
  });

  test('3. Negative file handling - unsupported format and empty 0-byte file stability', async () => {
    test.setTimeout(90000);

    const fileInput = page.locator('input[type="file"]').first();

    // Unsupported format (.exe) & empty 0-byte file
    await fileInput.setInputFiles([
      { name: 'unsupported-script.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') },
      { name: 'empty-file.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) },
    ]);

    // Application modal remains stable and responsive; clean up any staged entries
    await expect(page.getByRole('heading', { name: 'Drawing Attachments & Documents' })).toBeVisible();
    const removeBtns = page.locator('button[title="Remove staged file"]');
    while ((await removeBtns.count()) > 0) {
      await removeBtns.first().click();
    }
    await page.getByRole('button', { name: 'Close' }).click();
  });

  test('4. Save drawing with dummy-drawing.pdf, reopen Edit to verify persistence, and preview in Drawing Master', async () => {
    test.setTimeout(180000);

    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);
    await pages.customerDrawingsPage.fillDrawingRow(0, {
      ...SALES_DRAWINGS_DATA.part1,
      filePath: DUMMY_PDF_PATH,
      number: uploadDrawingNo,
      description: 'Upload & Preview Persistence Test',
    });

    await expect(pages.customerDrawingsPage.drawingRows.nth(0).locator('button[title="1 File(s)"]')).toBeVisible();
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();

    createdProjectId = await pages.customerDrawingsPage.submitRequirements();
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    if (!createdProjectId) {
      const createdRows = page.locator('table tbody tr')
        .filter({ hasText: new RegExp(CLIENT_TEST_DATA.clientName.split(' ')[0], 'i') })
        .filter({ hasText: '1 Drawing' })
        .filter({ hasText: 'Created' });
      await createdRows.first().waitFor({ state: 'visible', timeout: 30000 });
      const texts = await createdRows.allInnerTexts();
      createdProjectId = texts.map((t) => t.match(/PRO-\d{4}-\d+/)?.[0]).filter(Boolean).sort().reverse()[0] || null;
    }
    expect(createdProjectId).toBeTruthy();

    // Reload and reopen Edit to verify document association persisted
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    const savedRow = page.locator('table tbody tr').filter({ hasText: createdProjectId }).first();
    await expect(savedRow).toBeVisible({ timeout: 30000 });
    await savedRow.locator('button[title="Edit Client & Drawings"]').click();
    await page.getByRole('heading', { name: 'Update Client Requirement' }).waitFor({ state: 'visible', timeout: 15000 });
    await expect(pages.customerDrawingsPage.drawingRows.nth(0).getByPlaceholder('DRW-1001')).toHaveValue(uploadDrawingNo);

    // Send to Design and verify Preview Drawing in Drawing Master
    await page.goto('/sales/customer-drawing', { waitUntil: 'networkidle' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    const rowToSend = page.locator('table tbody tr').filter({ hasText: createdProjectId }).first();
    await rowToSend.getByRole('button', { name: 'Send to Design' }).click();
    const swalConfirm = page.locator('.swal2-popup:not(.swal2-toast) .swal2-confirm');
    if (await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)) {
      await swalConfirm.click();
    }
    await page.waitForLoadState('networkidle');
    await pages.customerDrawingsPage.logout();

    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await pages.drawingMasterPage.open();
    await pages.drawingMasterPage.drawingSearchInput.fill(uploadDrawingNo);
    await page.waitForLoadState('networkidle');

    await pages.drawingMasterPage.previewDrawing(uploadDrawingNo);
    await expect(pages.drawingMasterPage.getRow(uploadDrawingNo)).toBeVisible();
  });
});
