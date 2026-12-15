const { test: loginTest, expect } = require('./loginFixture');
const { TestDataUtils } = require('../utils/TestDataUtils');

/**
 * Primary test fixture combining PageFactory, Components, Auth, APIHelper, and JSON Test Data.
 */
const test = loginTest.extend({
  testData: async ({}, use) => {
    await use({
      login: TestDataUtils.loadJson('loginData.json'),
      sales: TestDataUtils.loadJson('salesData.json'),
      drawing: TestDataUtils.loadJson('drawingData.json'),
      itemMaster: TestDataUtils.loadJson('itemMasterData.json'),
      bom: TestDataUtils.loadJson('bomData.json'),
    });
  },
});

module.exports = { test, expect };
