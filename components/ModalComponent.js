const SELECTORS = require('../constants/Selectors');

/**
 * ModalComponent handles SweetAlert2 confirmation/rejection dialogs, toasts, and standard form modals.
 */
class ModalComponent {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
    this.swalPopup = page.locator(SELECTORS.SWAL_POPUP);
    this.swalConfirmBtn = page.locator(SELECTORS.SWAL_CONFIRM);
    this.swalCancelBtn = page.locator(SELECTORS.SWAL_CANCEL);
    this.toastPopup = page.locator(SELECTORS.SWAL_TOAST);
  }

  /**
   * Confirm a SweetAlert2 modal if it appears within the given timeout.
   * @param {number} [timeout=5000]
   * @returns {Promise<boolean>}
   */
  async confirmIfVisible(timeout = 5000) {
    const visible = await this.swalConfirmBtn
      .waitFor({ state: 'visible', timeout })
      .then(() => true)
      .catch(() => false);
    if (visible) {
      await this.swalConfirmBtn.click();
      await this.swalPopup.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    }
    return visible;
  }

  /**
   * Fill a reason input inside a SweetAlert2 modal and click the confirm button.
   * @param {string} reason
   * @param {string} [confirmButtonName='Reject']
   */
  async submitSwalReason(reason, confirmButtonName = 'Reject') {
    await this.swalPopup.waitFor({ state: 'visible', timeout: 10000 });
    const input = this.swalPopup.locator('input, textarea').first();
    if (await input.isVisible().catch(() => false)) {
      await input.fill(reason);
    }
    await this.swalPopup.getByRole('button', { name: confirmButtonName }).click();
    await this.page.waitForLoadState('networkidle');
  }
}

module.exports = { ModalComponent };
