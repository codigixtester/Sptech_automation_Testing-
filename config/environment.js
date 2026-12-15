/**
 * Environment configuration for SPTech Aluminium ERP automation.
 * Supports overriding via process.env (e.g. TEST_ENV, BASE_URL).
 */
const ENVIRONMENTS = {
  production: {
    name: 'production',
    baseUrl: 'https://sptech.codigixinfotech.com',
  },
  staging: {
    name: 'staging',
    baseUrl: process.env.STAGING_URL || 'https://sptech.codigixinfotech.com',
  },
  local: {
    name: 'local',
    baseUrl: process.env.LOCAL_URL || 'http://localhost:3000',
  },
};

const activeEnvName = (process.env.TEST_ENV || 'production').toLowerCase();
const activeEnv = ENVIRONMENTS[activeEnvName] || ENVIRONMENTS.production;

module.exports = {
  ENVIRONMENTS,
  activeEnvName,
  baseUrl: process.env.BASE_URL || activeEnv.baseUrl,
};
