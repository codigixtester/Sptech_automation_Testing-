const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Design Drawing Master Deletion', () => {
  test('should login to Design, open Drawing Master, and delete up to 20 deletable drawings', async ({ page }) => {
    test.setTimeout(600000);
    const pages = new PageFactory(page);
    const maxDeletes = 20;
    const deletedDrawings = [];
    const deletedSet = new Set();
    const skippedLocked = new Set();

    // 1. Login to Design and open Drawing Master
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });

    await pages.drawingMasterPage.open();
    await expect(page).toHaveURL(/\/design\/drawing-master/);

    // Expand rows per page to 100
    const rowsPerPage = page.getByRole('combobox').first();
    if (await rowsPerPage.isVisible({ timeout: 5000 }).catch(() => false)) {
      await rowsPerPage.selectOption('100');
      await page.waitForLoadState('networkidle');
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    }

    // 2. Delete up to 20 deletable drawings across pages
    let currentPage = 1;
    let attempts = 0;
    while (deletedDrawings.length < maxDeletes && attempts < 60) {
      attempts += 1;
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

      const candidateRows = page.locator('table tbody tr');
      const count = await candidateRows.count();
      let selectedDrawingNo = null;

      for (let i = 0; i < count; i++) {
        const drwNo = (await candidateRows.nth(i).locator('td').nth(2).innerText()).trim();
        if (drwNo && !skippedLocked.has(drwNo) && !deletedSet.has(drwNo)) {
          selectedDrawingNo = drwNo;
          break;
        }
      }

      if (!selectedDrawingNo) {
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

      const row = page
        .locator('table tbody tr')
        .filter({ hasText: selectedDrawingNo })
        .first();
      await row.waitFor({ state: 'visible', timeout: 10000 });

      const clicked = await row.locator('button[title="Delete Drawing"]').click({ timeout: 10000 }).then(() => true).catch(() => false);
      if (!clicked) {
        continue;
      }
      const modal = page.locator('.swal2-popup:not(.swal2-toast)');
      const hasModal = await modal.waitFor({ state: 'visible', timeout: 2500 }).then(() => true).catch(() => false);
      if (!hasModal) {
        skippedLocked.add(selectedDrawingNo);
        continue;
      }

      const delPromise = page
        .waitForResponse((res) => res.request().method() === 'DELETE', { timeout: 15000 })
        .catch(() => null);
      await modal.locator('.swal2-confirm').click();
      const res = await delPromise;

      if (!res || res.status() >= 400) {
        skippedLocked.add(selectedDrawingNo);
        continue;
      }

      await row.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
      await page.waitForLoadState('networkidle');
      deletedSet.add(selectedDrawingNo);
      deletedDrawings.push(selectedDrawingNo);
    }

    console.log(`Deleted ${deletedDrawings.length} drawing(s):`, deletedDrawings);
    if (skippedLocked.size > 0) {
      console.log('Skipped locked drawings (backend blocked):', Array.from(skippedLocked));
    }

    // Verify deleted drawings stay removed after reload
    if (deletedDrawings.length > 0) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
      for (const drw of deletedDrawings) {
        await expect(page.locator('table tbody tr').filter({ hasText: drw })).toHaveCount(0);
      }
    }
  });
});
