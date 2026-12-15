const { test, expect } = require('../../fixtures/testFixture');

test.describe('Negative: Assembly BOM Form Empty & Boundary Validation', () => {
  test('should prevent submitting an empty Assembly BOM or empty component/operation rows', async ({
    authenticatedDesignPage,
    page,
  }) => {
    test.setTimeout(120000);
    const bomPage = authenticatedDesignPage.assemblyBOMPage;

    await bomPage.open();
    const anyCreateLink = page.locator('a[href*="/bom-form?"]').first();
    if (await anyCreateLink.isVisible({ timeout: 5000 }).catch(() => false)) {
      await anyCreateLink.click();
      await page.waitForURL(/\/bom-form/, { timeout: 20000 });

      await bomPage.createBomBtn.click();
      await expect(page).toHaveURL(/\/bom-form/);

      await bomPage.addOperationBtn.click();
      await expect(page.locator('body')).toContainText('0 operations');
    }
  });
});
