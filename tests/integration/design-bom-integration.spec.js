const { test, expect } = require('../../fixtures/testFixture');

test.describe('Integration: Existing Part BOMs Available in Assembly BOM Component Lookup', () => {
  test('should verify existing finalized Part BOMs from JSON data appear in Assembly BOM component search', async ({
    authenticatedDesignPage,
    testData,
    page,
  }) => {
    test.setTimeout(120000);
    const bomPage = authenticatedDesignPage.assemblyBOMPage;
    const { part1, part2 } = testData.bom.existingPartBoms;

    await bomPage.open();
    await bomPage.searchDrawingOrProject('DRW-ASM');

    const createLink = page.locator('a[href*="item_group=Assembly"]').first();
    await expect(createLink).toBeVisible({ timeout: 20000 });
    await createLink.click();
    await page.waitForURL(/\/bom-form/, { timeout: 20000 });

    await bomPage.ensureComponentInputVisible();
    await bomPage.componentSearchInput.fill(part1.drawingNo);
    await expect(page.getByText(new RegExp(part1.drawingNo)).first()).toBeVisible({ timeout: 15000 });

    await bomPage.componentSearchInput.fill(part2.drawingNo);
    await expect(page.getByText(new RegExp(part2.drawingNo)).first()).toBeVisible({ timeout: 15000 });
  });
});
