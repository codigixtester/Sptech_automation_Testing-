/**
 * PaginationComponent encapsulates Next/Previous and page-number navigation controls.
 */
class PaginationComponent {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
    this.nextBtn = page.getByRole('button', { name: /Next/i });
    this.prevBtn = page.getByRole('button', { name: /Previous|Prev/i });
  }

  async goToNextPage() {
    if (await this.nextBtn.isEnabled().catch(() => false)) {
      await this.nextBtn.click();
      await this.page.waitForLoadState('networkidle');
    }
  }

  async goToPreviousPage() {
    if (await this.prevBtn.isEnabled().catch(() => false)) {
      await this.prevBtn.click();
      await this.page.waitForLoadState('networkidle');
    }
  }
}

module.exports = { PaginationComponent };
