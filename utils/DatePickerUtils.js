/**
 * DatePickerUtils formats and fills HTML date inputs consistently.
 */
class DatePickerUtils {
  /**
   * Format a Date object as YYYY-MM-DD.
   * @param {Date} [date=new Date()]
   * @returns {string}
   */
  static toIsoDate(date = new Date()) {
    return date.toISOString().split('T')[0];
  }

  /**
   * Fill a date input locator with YYYY-MM-DD.
   * @param {import('@playwright/test').Locator} dateInputLocator
   * @param {string} isoDate
   */
  static async setDate(dateInputLocator, isoDate) {
    await dateInputLocator.fill(isoDate);
  }
}

module.exports = { DatePickerUtils };
