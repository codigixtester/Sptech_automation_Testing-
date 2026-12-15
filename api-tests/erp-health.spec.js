const { test, expect } = require('../fixtures/testFixture');

test.describe('API: SPTech ERP Availability & Health Checks', () => {
  test('should return HTTP 200 for the ERP root application endpoint', async ({ apiHelper }) => {
    const res = await apiHelper.get('/');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body.length).toBeGreaterThan(0);
  });
});
