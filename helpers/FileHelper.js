const fs = require('fs');
const path = require('path');

/**
 * FileHelper provides safe filesystem checks and artifact path resolution.
 */
class FileHelper {
  /**
   * Ensure a directory exists, creating it recursively if needed.
   * @param {string} dirPath
   */
  static ensureDir(dirPath) {
    const resolved = path.resolve(dirPath);
    if (!fs.existsSync(resolved)) {
      fs.mkdirSync(resolved, { recursive: true });
    }
    return resolved;
  }

  /**
   * Check whether a file exists on disk.
   * @param {string} filePath
   * @returns {boolean}
   */
  static exists(filePath) {
    return fs.existsSync(path.resolve(filePath));
  }
}

module.exports = { FileHelper };
