const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../pages/LoginPage');
const { CustomerRequirementDeletePage } = require('../../pages/sales/CustomerRequirementDeletePage');
const { ROLES } = require('../../utils/testData');

test.describe('Customer Requirement Deletion', () => {
  test('should login to Sales, open Customer Drawings, and delete up to 20 deletable Gabriel India Ltd - Chakan requirements', async ({ page }) => {
    test.setTimeout(600000);

    const loginPage = new LoginPage(page);
    const deletePage = new CustomerRequirementDeletePage(page);
    const targetCustomer = 'Gabriel India Ltd - Chakan';
    const maxDeletes = 20;
    const deletedIds = [];

    // Accept native browser confirm dialogs if triggered by Delete
    page.on('dialog', async (dialog) => {
      await dialog.accept().catch(() => {});
    });

    // 1. Login to Sales and navigate to Customer Drawings
    await loginPage.open();
    await loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 30000 });

    await deletePage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);
    await expect(deletePage.pageHeading).toBeVisible();

    // Expand rows per page to 100 so deletable "Created" rows are visible
    const rowsPerPage = page.getByRole('combobox').first();
    if (await rowsPerPage.isVisible({ timeout: 5000 }).catch(() => false)) {
      await rowsPerPage.selectOption('100');
      await page.waitForLoadState('networkidle');
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    }

    // 2. Delete up to 20 deletable ("Created") records for "Gabriel India Ltd - Chakan"
    for (let i = 0; i < maxDeletes; i++) {
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

      const targetRow = deletePage.tableRows
        .filter({ hasText: targetCustomer })
        .filter({ hasText: 'Created' })
        .first();

      const hasRow = await targetRow.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
      if (!hasRow) {
        break;
      }

      const rowText = await targetRow.innerText();
      if (!rowText.includes(targetCustomer) || !rowText.includes('Created')) {
        continue;
      }

      const projectId = rowText.match(/PRO-\d{4}-\d+/)?.[0];
      expect(projectId).toBeTruthy();

      const lockedRow = deletePage.tableRows
        .filter({ hasText: projectId })
        .filter({ hasText: targetCustomer })
        .filter({ hasText: 'Created' })
        .first();
      await lockedRow.waitFor({ state: 'visible', timeout: 10000 });

      const deletePromise = page
        .waitForResponse(
          (res) => res.request().method() === 'DELETE' && res.status() >= 200 && res.status() < 400,
          { timeout: 30000 }
        )
        .catch(() => null);

      await lockedRow.locator('button[title="Delete Project & Drawings"]').click();

      const hasModal = await deletePage.confirmPopup.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
      if (hasModal) {
        await deletePage.confirmDeleteBtn.click();
      }

      const deleteRes = await deletePromise;
      expect(deleteRes).toBeTruthy();
      expect(deleteRes.status()).toBeLessThan(400);

      await deletePage.successToast.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
      await page.waitForLoadState('networkidle');
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
      await expect(deletePage.getRecordRow(projectId)).toHaveCount(0, { timeout: 30000 });
      deletedIds.push(projectId);
    }

    console.log(`Deleted ${deletedIds.length} "Created" Gabriel India Ltd - Chakan requirement(s):`, deletedIds);

    // 3. Refresh the page and verify all deleted records stay deleted
    if (deletedIds.length > 0) {
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
      for (const id of deletedIds) {
        await expect(deletePage.getRecordRow(id)).toHaveCount(0);
      }
    }
  });
});
