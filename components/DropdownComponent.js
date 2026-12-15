/**
 * DropdownComponent handles native <select> elements and searchable ERP autocomplete inputs.
 */
class DropdownComponent {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
  }

  /**
   * Wait for a <select> to have at least `minOptions` options and select by value or label.
   * @param {import('@playwright/test').Locator} selectLocator
   * @param {string} optionValueOrLabel
   * @param {number} [minOptions=2]
   */
  async selectWhenReady(selectLocator, optionValueOrLabel, minOptions = 2) {
    await selectLocator.locator('option').nth(minOptions - 1).waitFor({ state: 'attached', timeout: 15000 });
    await selectLocator.selectOption(optionValueOrLabel);
  }

  /**
   * Type into a searchable autocomplete input and click the matching dropdown option.
   * @param {import('@playwright/test').Locator} inputLocator
   * @param {string} searchText
   * @param {string|RegExp} [optionPattern]
   */
  async selectFromSearchable(inputLocator, searchText, optionPattern = new RegExp(searchText)) {
    await inputLocator.click();
    await inputLocator.fill(searchText);
    const option = this.page.getByText(optionPattern).first();
    await option.waitFor({ state: 'visible', timeout: 15000 });
    await option.click();
  }
}

module.exports = { DropdownComponent };
