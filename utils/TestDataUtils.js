const fs = require('fs');
const path = require('path');

/**
 * TestDataUtils loads JSON test data files and generates unique suffixes for isolated runs.
 */
class TestDataUtils {
  /**
   * Load and parse a JSON file from the test-data/ directory.
   * @param {string} fileName - e.g. 'bomData.json'
   * @returns {any}
   */
  static loadJson(fileName) {
    const fullPath = path.resolve(__dirname, '..', 'test-data', fileName);
    return JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
  }

  /**
   * Generate a short unique numeric suffix for test identifiers.
   * @returns {string}
   */
  static uniqueSuffix() {
    return Date.now().toString().slice(-5);
  }
}

module.exports = { TestDataUtils };
