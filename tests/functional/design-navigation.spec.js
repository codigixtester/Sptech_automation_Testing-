const { test, expect } = require('../../fixtures/testFixture');
const URLs = require('../../constants/URLs');
const { DESIGN_MODULES } = require('../../constants/TestConstants');

test.describe('Functional: Design Module Navigation & Data-Driven Verification', () => {
  test('should navigate across Drawing Master, Items Master, and Part Details using SidebarComponent', async ({
    authenticatedDesignPage,
    components,
    page,
  }) => {
    test.setTimeout(120000);

    await components.sidebar.openModule(DESIGN_MODULES.DRAWING_MASTER);
    await expect(page).toHaveURL(new RegExp(URLs.DESIGN.DRAWING_MASTER));
    await expect(authenticatedDesignPage.drawingMasterPage.drawingMasterHeading).toBeVisible();

    await components.sidebar.openModule(DESIGN_MODULES.ITEMS_MASTER);
    await expect(page).toHaveURL(new RegExp(URLs.DESIGN.ITEMS_MASTER));
    await expect(authenticatedDesignPage.itemsMasterPage.itemsMasterHeading).toBeVisible();

    await components.sidebar.openModule(DESIGN_MODULES.PART_DETAILS);
    await expect(page).toHaveURL(new RegExp(URLs.DESIGN.BOM_CREATION));
    await expect(authenticatedDesignPage.assemblyBOMPage.partCreationHeading).toBeVisible();
  });
});
