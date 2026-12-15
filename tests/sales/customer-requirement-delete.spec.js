const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../pages/LoginPage');
const { CustomerRequirementDeletePage } = require('../../pages/sales/CustomerRequirementDeletePage');
const { ROLES } = require('../../utils/testData');

test.describe('Customer Requirement Deletion', () => {
  test('should login to Sales, open Customer Drawings, and delete up to 10 deletable Gabriel India Ltd - Chakan requirements (Created or Design In Review)', async ({ page }) => {
    test.setTimeout(600000);

    const loginPage = new LoginPage(page);
    const deletePage = new CustomerRequirementDeletePage(page);
    const targetCustomer = 'Gabriel India Ltd - Chakan';
    const deletableStatusRegex = /Created|Design In Review/;
    const maxDeletes = 10;
    const deletedIds = [];
    const skippedLockedIds = new Set();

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

    // 2. Delete up to 10 deletable ("Created" or "Design In Review") records for "Gabriel India Ltd - Chakan" across pages
    let currentPage = 1;
    let attempts = 0;
    while (deletedIds.length < maxDeletes && attempts < 30) {
      attempts += 1;
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

      const candidateRows = deletePage.tableRows
        .filter({ hasText: targetCustomer })
        .filter({ hasText: deletableStatusRegex });

      const candidateCount = await candidateRows.count();
      let selectedProjectId = null;

      for (let idx = 0; idx < candidateCount; idx++) {
        const txt = await candidateRows.nth(idx).innerText();
        const pid = txt.match(/PRO-\d{4}-\d+/)?.[0];
        if (pid && !skippedLockedIds.has(pid)) {
          selectedProjectId = pid;
          break;
        }
      }

      if (!selectedProjectId) {
        currentPage += 1;
        const nextPageBtn = page.getByRole('button', { name: String(currentPage), exact: true });
        if (await nextPageBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await nextPageBtn.click();
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(800);
          continue;
        }
        break;
      }

      const projectId = selectedProjectId;
      const lockedRow = deletePage.tableRows
        .filter({ hasText: projectId })
        .filter({ hasText: targetCustomer })
        .filter({ hasText: deletableStatusRegex })
        .first();
      await lockedRow.waitFor({ state: 'visible', timeout: 10000 });

      await lockedRow.locator('button[title="Delete Project & Drawings"]').click();

      const hasModal = await deletePage.confirmPopup.waitFor({ state: 'visible', timeout: 2500 }).then(() => true).catch(() => false);
      if (!hasModal) {
        // Blocked by toast (e.g. "bom allready sent...") — skip immediately without waiting 15s
        skippedLockedIds.add(projectId);
        continue;
      }

      const deletePromise = page
        .waitForResponse((res) => res.request().method() === 'DELETE', { timeout: 15000 })
        .catch(() => null);

      await deletePage.confirmDeleteBtn.click();

      const deleteRes = await deletePromise;
      if (!deleteRes || deleteRes.status() >= 400) {
        skippedLockedIds.add(projectId);
        continue;
      }

      await deletePage.successToast.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
      await page.waitForLoadState('networkidle');
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
      await expect(deletePage.getRecordRow(projectId)).toHaveCount(0, { timeout: 30000 });
      deletedIds.push(projectId);
    }

    console.log(`Deleted ${deletedIds.length} Gabriel India Ltd - Chakan requirement(s):`, deletedIds);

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
