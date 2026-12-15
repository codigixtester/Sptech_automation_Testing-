const { test, expect } = require('../../fixtures/testFixture');

test.describe('Regression: Core ERP Role Login & Logout Flow', () => {
  test('should log in with Design role from JSON test data and log out cleanly', async ({
    pages,
    components,
    testData,
    page,
  }) => {
    test.setTimeout(90000);
    const designRole = testData.login.roles.design;

    await pages.loginPage.open();
    await expect(pages.loginPage.platformHeading).toBeVisible();
    await pages.loginPage.loginWithDemoRole(designRole.buttonName);
    await expect(page).toHaveURL(new RegExp(designRole.expectedUrlPattern), { timeout: 30000 });

    await components.header.logout();
    await expect(pages.loginPage.platformHeading).toBeVisible();
  });
});
