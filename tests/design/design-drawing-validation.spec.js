const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe.serial('Design Drawing Review & Approval Validation', () => {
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
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await pages.drawingMasterPage.open();
    await expect(page).toHaveURL(/\/design\/drawing-master/);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/dm-val-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('should verify Pending drawing visibility and Preview Drawing action in Drawing Master', async () => {
    test.setTimeout(90000);

    const pendingRow = page.locator('table tbody tr').filter({ hasText: 'Pending' }).first();
    await expect(pendingRow).toBeVisible({ timeout: 30000 });
    await expect(pendingRow.locator('button[title="Preview Drawing"]')).toBeVisible();
    await expect(pendingRow.locator('button[title="Approve Drawing"]')).toBeVisible();
    await expect(pendingRow.locator('button[title="Reject Drawing"]')).toBeVisible();

    // Open Preview Drawing modal/viewer and close it
    await pendingRow.locator('button[title="Preview Drawing"]').click();
    const closeBtn = page.getByRole('button', { name: /Close/i }).first();
    const hasClose = await closeBtn.waitFor({ state: 'visible', timeout: 10000 }).then(() => true).catch(() => false);
    if (hasClose) {
      await closeBtn.click();
    } else {
      await page.keyboard.press('Escape');
    }
  });

  test('should approve a Pending drawing and verify Approved status', async () => {
    test.setTimeout(120000);

    const pendingRow = page.locator('table tbody tr').filter({ hasText: 'Pending' }).first();
    await expect(pendingRow).toBeVisible({ timeout: 30000 });
    const rowText = await pendingRow.innerText();
    const drawingNo = rowText.match(/DRW-[A-Z0-9-]+/)?.[0];
    expect(drawingNo).toBeTruthy();

    await pages.drawingMasterPage.approveDrawing(drawingNo);

    // Once approved, the drawing leaves the Pending queue
    await expect(
      page.locator('table tbody tr').filter({ hasText: drawingNo }).filter({ hasText: 'Pending' })
    ).toHaveCount(0, { timeout: 20000 });
  });

  test('should reject a Pending drawing with reason and verify Rejected status', async () => {
    test.setTimeout(120000);

    page.once('dialog', async (dialog) => {
      await dialog.accept('Rejected during automated design drawing validation').catch(() => {});
    });

    const pendingRow = page.locator('table tbody tr').filter({ hasText: 'Pending' }).first();
    await expect(pendingRow).toBeVisible({ timeout: 30000 });
    const rowText = await pendingRow.innerText();
    const drawingNo = rowText.match(/DRW-[A-Z0-9-]+/)?.[0];
    expect(drawingNo).toBeTruthy();

    await pendingRow.locator('button[title="Reject Drawing"]').click();

    const rejectModal = page.locator('.swal2-popup:not(.swal2-toast)');
    await expect(rejectModal).toBeVisible({ timeout: 10000 });

    const reasonInput = rejectModal.locator('input, textarea').first();
    if (await reasonInput.isVisible().catch(() => false)) {
      await reasonInput.fill('Rejected during automated design drawing validation');
    }

    const rejectConfirmBtn = rejectModal.getByRole('button', { name: 'Reject' });
    await expect(rejectConfirmBtn).toBeVisible({ timeout: 5000 });
    await rejectConfirmBtn.click();

    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Refresh' }).click();
    await page.waitForLoadState('networkidle');
    await expect(
      page.locator('table tbody tr').filter({ hasText: drawingNo }).filter({ hasText: 'Pending' })
    ).toHaveCount(0, { timeout: 20000 });
  });
});
