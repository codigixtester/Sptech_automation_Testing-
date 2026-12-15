const path = require('path');

/**
 * UploadUtils handles file input uploads across drawing and document modals.
 */
class UploadUtils {
  /**
   * Upload a file to an <input type="file"> locator.
   * @param {import('@playwright/test').Locator} fileInputLocator
   * @param {string} filePath
   */
  static async uploadFile(fileInputLocator, filePath) {
    const resolved = path.resolve(filePath);
    await fileInputLocator.setInputFiles(resolved);
  }
}

module.exports = { UploadUtils };
