# SPTech Playwright Execution Guide

## Prerequisites
- Node.js installed
- Dependencies installed via `npm install`

## NPM Execution Commands
- **Smoke Suite:** `npm run test:smoke`
- **Auth Suite:** `npm run test:auth`
- **Design Suite:** `npm run test:design`
- **Sales Suite:** `npm run test:sales`
- **Functional Suite:** `npm run test:functional`
- **Negative Suite:** `npm run test:negative`
- **Regression Suite:** `npm run test:regression`
- **Integration Suite:** `npm run test:integration`
- **E2E Suite:** `npm run test:e2e`
- **API Health Suite:** `npm run test:api`
- **Full Chromium Suite:** `npm run test:all`
- **Open HTML Report:** `npm run report`

## Environment Overrides
Override target environment URL without editing config files:
```powershell
$env:BASE_URL="https://sptech.codigixinfotech.com"; npm run test:smoke
```
