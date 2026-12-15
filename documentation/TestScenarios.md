# SPTech ERP Test Scenarios Coverage

## Suite Categories
- **Auth (`tests/auth/`)**: Quick Demo Access role login and dashboard verification.
- **Smoke (`tests/smoke/`)**: Core ERP smoke suite across Login, Item Master, Design Master, and Part Details.
- **Functional (`tests/functional/`)**: Sidebar module navigation and functional workflows (`design-navigation.spec.js`).
- **Negative (`tests/negative/`)**: Empty submission & boundary validation (`bom-negative.spec.js`).
- **Regression (`tests/regression/`)**: Core login/logout & cross-module stability (`erp-core-regression.spec.js`).
- **Integration (`tests/integration/`)**: Existing Part BOM lookup inside Assembly BOM creation (`design-bom-integration.spec.js`).
- **Design / BOM (`tests/design/`)**: Part BOM creation, Assembly BOM creation/mapping/operations/edit/persistence (`assembly-bom.spec.js`), Drawing Master, Items Master, and BOM deletion.
- **E2E (`tests/e2e/`)**: Sales → Design → Part BOM → Assembly BOM end-to-end flow (`sales-to-design.spec.js`).
- **API (`api-tests/`)**: ERP root endpoint health check (`erp-health.spec.js`).
