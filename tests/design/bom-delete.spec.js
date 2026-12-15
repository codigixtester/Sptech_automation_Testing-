const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Design BOM Deletion', () => {
  test('should login to Design, open Part Details, and delete a test BOM safely', async ({ page }) => {
    test.setTimeout(180000);
    const pages = new PageFactory(page);

    // 1. Login to Design and open Part Details (Part Creation Center)
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });

    await pages.partDetailsPage.open();
    await expect(page).toHaveURL(/\/design\/bom-creation/);
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 });

    // 2. Search for our recent automation test BOM with an active BOM (non-zero cost / Completed)
    const searchTarget = 'SIDEL';
    await pages.partDetailsPage.searchPartDetails(searchTarget);

    const targetRow = page
      .locator('table tbody tr')
      .filter({ hasText: /PRO-\d{4}-\d+/ })
      .filter({ hasText: /₹[1-9]/ })
      .first();
    const hasRow = await targetRow.waitFor({ state: 'visible', timeout: 10000 }).then(() => true).catch(() => false);
    if (!hasRow) {
      console.log(`No matching test BOM rows found for "${searchTarget}".`);
      return;
    }

    const rowText = await targetRow.innerText();
    const projectId = rowText.match(/PRO-\d{4}-\d+/)?.[0];
    expect(projectId).toBeTruthy();

    // 3. Click "Delete All Client BOMs" on that test row and confirm
    const deleteBtn = targetRow.locator('button[title="Delete All Client BOMs"]');
    await expect(deleteBtn).toBeVisible({ timeout: 10000 });
    await deleteBtn.click();

    const confirmModal = page.locator('.swal2-popup:not(.swal2-toast)');
    const hasModal = await confirmModal.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
    const delPromise = page
      .waitForResponse((res) => res.request().method() === 'DELETE' && res.status() < 400, { timeout: 20000 })
      .catch(() => null);

    if (hasModal) {
      await confirmModal.locator('.swal2-confirm').click();
    }

    const delRes = await delPromise;
    expect(delRes).toBeTruthy();
    console.log('Deleted BOM for project:', projectId);

    // 4. Reload and verify the BOM is deleted / cleared
    await page.waitForLoadState('networkidle');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await pages.partDetailsPage.searchPartDetails(projectId);
    const deletedBomRow = page.locator('table tbody tr').filter({ hasText: projectId }).first();
    await expect(deletedBomRow).toBeVisible({ timeout: 15000 });
    await expect(deletedBomRow).toContainText('₹0.00', { timeout: 15000 });
  });
});
