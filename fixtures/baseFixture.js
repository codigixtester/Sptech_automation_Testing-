const base = require('@playwright/test');
const { PageFactory } = require('../pages/PageFactory');
const { SidebarComponent } = require('../components/SidebarComponent');
const { HeaderComponent } = require('../components/HeaderComponent');
const { TableComponent } = require('../components/TableComponent');
const { ModalComponent } = require('../components/ModalComponent');
const { DropdownComponent } = require('../components/DropdownComponent');
const { PaginationComponent } = require('../components/PaginationComponent');

/**
 * Base fixture injecting PageFactory, reusable UI components, and failure screenshot capture.
 */
const test = base.test.extend({
  pages: async ({ page }, use, testInfo) => {
    page.setDefaultNavigationTimeout(60000);
    const factory = new PageFactory(page);
    await use(factory);

    if (testInfo.status !== testInfo.expectedStatus) {
      const safeTitle = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      const screenshotPath = `screenshots/fail-${safeTitle}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => {});
    }
  },

  components: async ({ page }, use) => {
    await use({
      sidebar: new SidebarComponent(page),
      header: new HeaderComponent(page),
      table: new TableComponent(page),
      modal: new ModalComponent(page),
      dropdown: new DropdownComponent(page),
      pagination: new PaginationComponent(page),
    });
  },
});

module.exports = { test, expect: base.expect };
