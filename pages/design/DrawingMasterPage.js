const { BasePage } = require('../BasePage');

/**
 * DrawingMasterPage manages the Design -> Drawing Master page.
 */
class DrawingMasterPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.drawingMasterHeading = page.getByRole('heading', { name: 'Drawing Master' });
    this.drawingSearchInput = page.getByPlaceholder('Search by Drawing No, Client or Description...');
    this.tableSearchInput = page.getByPlaceholder('Search...');
    this.drawingTable = page.locator('table');
  }

  async open() {
    await this.navigateToModule('Drawing Master');
    await this.drawingMasterHeading.waitFor({ state: 'visible' });
    const rowButton = this.page.locator('table tbody tr button').first();
    const loaded = await rowButton.waitFor({ state: 'visible', timeout: 20000 }).then(() => true).catch(() => false);
    if (!loaded) {
      await this.page.getByRole('button', { name: 'Refresh' }).click();
      await rowButton.waitFor({ state: 'visible', timeout: 45000 });
    }
  }

  /**
   * Search drawings in Drawing Master.
   * @param {string} query
   */
  async searchDrawing(query) {
    await this.tableSearchInput.fill(query);
    await this.page.waitForTimeout(3000);
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Approve a specific drawing in Drawing Master and wait until its status becomes Approved.
   * @param {string} drawingNo
   */
  async approveDrawing(drawingNo) {
    let targetRow = this.page.locator('table tbody tr').filter({ hasText: drawingNo }).first();
    const alreadyVisible = await targetRow
      .waitFor({ state: 'visible', timeout: 5000 })
      .then(() => true)
      .catch(() => false);

    if (!alreadyVisible) {
      await this.searchDrawing(drawingNo);
      targetRow = this.page.locator('table tbody tr').filter({ hasText: drawingNo }).first();
      const foundInTableSearch = await targetRow
        .waitFor({ state: 'visible', timeout: 5000 })
        .then(() => true)
        .catch(() => false);

      if (!foundInTableSearch) {
        await this.tableSearchInput.fill('');
        await this.drawingSearchInput.fill(drawingNo);
        await this.page.waitForTimeout(2000);
        await this.page.waitForLoadState('networkidle');
        const foundInTopSearch = await targetRow
          .waitFor({ state: 'visible', timeout: 5000 })
          .then(() => true)
          .catch(() => false);

        if (!foundInTopSearch) {
          await this.drawingSearchInput.fill('');
          await this.page.getByRole('button', { name: 'Refresh' }).click();
          await this.page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
          await this.searchDrawing(drawingNo);
        }
      }
    }

    await targetRow.waitFor({ state: 'visible', timeout: 20000 });

    const approveBtn = targetRow.getByRole('button', { name: 'Approve Drawing' });
    if (await approveBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await approveBtn.click();
      const swalConfirm = this.page.locator('.swal2-confirm');
      const hasConfirm = await swalConfirm.waitFor({ state: 'visible', timeout: 2500 }).then(() => true).catch(() => false);
      if (hasConfirm) {
        await swalConfirm.click();
      }
      await approveBtn.waitFor({ state: 'hidden', timeout: 20000 });
    }
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Return the table row matching a drawing number.
   * @param {string} drawingNo
   */
  getRow(drawingNo) {
    return this.page.locator('table tbody tr').filter({ hasText: drawingNo }).first();
  }

  /**
   * Open Preview Drawing for a specific drawing number and close it.
   * @param {string} drawingNo
   */
  async previewDrawing(drawingNo) {
    const row = this.getRow(drawingNo);
    await row.waitFor({ state: 'visible', timeout: 20000 });
    await row.locator('button[title="Preview Drawing"]').click();
    const closeBtn = this.page.getByRole('button', { name: /Close/i }).first();
    if (await closeBtn.waitFor({ state: 'visible', timeout: 10000 }).then(() => true).catch(() => false)) {
      await closeBtn.click();
    } else {
      await this.page.keyboard.press('Escape');
    }
  }

  /**
   * Reject a Pending drawing in Drawing Master and refresh the table.
   * @param {string} drawingNo
   * @param {string} [reason]
   */
  async rejectDrawing(drawingNo, reason = 'Rejected during automated validation') {
    const row = this.getRow(drawingNo);
    await row.waitFor({ state: 'visible', timeout: 20000 });
    await row.locator('button[title="Reject Drawing"]').click();

    const rejectModal = this.page.locator('.swal2-popup:not(.swal2-toast)');
    await rejectModal.waitFor({ state: 'visible', timeout: 10000 });

    const reasonInput = rejectModal.locator('input, textarea').first();
    if (await reasonInput.isVisible().catch(() => false)) {
      await reasonInput.fill(reason);
    }

    await rejectModal.getByRole('button', { name: 'Reject' }).click();
    await this.page.waitForLoadState('networkidle');
    await this.page.getByRole('button', { name: 'Refresh' }).click();
    await this.page.waitForLoadState('networkidle');
  }
}

module.exports = { DrawingMasterPage };
