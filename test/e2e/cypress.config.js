// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { readdirSync } from 'node:fs';
import { defineConfig } from 'cypress';

import setupPlugins, { checksExecutionLast } from './cypress/plugins/index.js';

const DEMO = 'demo';
const DEV = 'dev';

const calculateWandaUrl = (config) => {
  const { wandaUrl, wanda_mode: wandaMode } = config.expose;

  if (wandaUrl) return wandaUrl;
  return wandaMode === DEMO
    ? 'http://localhost:4001'
    : `${config.baseUrl}/wanda`;
};

const E2E_DIR = 'cypress/e2e';

const orderedSpecs = () =>
  checksExecutionLast(
    readdirSync(E2E_DIR)
      .filter((file) => file.endsWith('.cy.js'))
      .sort()
      .map((file) => `${E2E_DIR}/${file}`)
  );

export default defineConfig({
  viewportWidth: 1366,
  viewportHeight: 768,
  defaultCommandTimeout: 10000,
  // Default public configuration (can be overridden by environment variables)
  expose: {
    project_root: '../..',
    photofinish_binary: 'photofinish',
    idp_url: 'http://localhost:8081',
    wanda_mode: DEMO, //demo: local dev instance with, docker compose with wanda profile / prod: instance installed via rpm
    web_mode: DEV, //dev: local dev instance / prod: instance installed via rpm
    is_regression_test: false,
  },
  // Internal Cypress environment variables (not exposed by default)
  env: {
    heartbeat_interval: 5000,
    login_user: 'admin',
    login_password: 'adminpassword',
  },
  e2e: {
    // We've imported your old cypress plugins here.
    // You may want to clean this up later by importing these.
    async setupNodeEvents(on, config) {
      config.expose.wandaUrl = calculateWandaUrl(config);
      return setupPlugins(on, config);
    },
    specPattern: orderedSpecs(),
    testIsolation: false,
    baseUrl: 'http://localhost:4000',
  },
});
