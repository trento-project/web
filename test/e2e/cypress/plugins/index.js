// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

/// <reference types="cypress" />
// ***********************************************************
// This example plugins/index.js can be used to load plugins
//
// You can change the location of this file or turn off loading
// the plugins file with the 'pluginsFile' configuration option.
//
// You can read more here:
// https://on.cypress.io/plugins-guide
// ***********************************************************

// This function is called when a project is opened or re-opened (e.g. due to
// the project's config changing)

/**
 * @type {Cypress.PluginConfig}
 */

import { exec } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import { promisify } from 'node:util';
import cypressSplit from 'cypress-split';
import webpack from '@cypress/webpack-preprocessor';

import webpackConfig from '../../webpack.config.js';

const execAsync = promisify(exec);
let heartbeatsIntervals = {};

const EXEC_DEFAULT_TIMEOUT = 60000;

// Specs share the same stack and run sequentially, so order matters.
// Specs that run real checks executions change the checks health of the clusters
// for good (it cannot go back to unknown), so they always run last.
const CHECKS_EXECUTION_SPECS = ['checks_customization.cy.js'];

const isChecksExecutionSpec = (spec) =>
  CHECKS_EXECUTION_SPECS.includes(spec.split('/').pop());

export const checksExecutionLast = (specs) => [
  ...specs.filter((spec) => !isChecksExecutionSpec(spec)),
  ...specs.filter(isChecksExecutionSpec),
];

export default (on, config) => {
  // `on` is used to hook into various events Cypress emits
  // `config` is the resolved Cypress config

  cypressSplit(on, config, checksExecutionLast);
  on('task', {
    async exec({ command, timeout = EXEC_DEFAULT_TIMEOUT }) {
      return await execAsync(command, { timeout });
    },
    searchEmailInMailpit({ subject, options }) {
      return searchEmailInMailpit(subject, options);
    },
    deleteAllEmailsFromMailpit,
    startAgentHeartbeat({ agents, apiKey }) {
      const url = new URL(config.baseUrl);
      const isHttps = url.protocol === 'https:';
      const transport = isHttps ? https : http;

      const heartbeat = (agentId) => {
        transport
          .request({
            host: url.hostname,
            path: `/api/v1/hosts/${agentId}/heartbeat`,
            port: url.port || (isHttps ? 443 : 80),
            method: 'POST',
            headers: apiKey ? { 'X-Trento-ApiKey': apiKey } : {},
          })
          .end();
      };

      agents.forEach((agentId) => {
        heartbeat(agentId);
        clearInterval(heartbeatsIntervals[agentId]);
        heartbeatsIntervals[agentId] = setInterval(
          () => heartbeat(agentId),
          config.env.heartbeat_interval
        );
      });

      return null;
    },
    stopAgentsHeartbeat({ agents = [] }) {
      const agentIds = agents.length
        ? agents
        : Object.keys(heartbeatsIntervals);
      agentIds.forEach((agentId) => {
        clearInterval(heartbeatsIntervals[agentId]);
        delete heartbeatsIntervals[agentId];
      });

      return null;
    },
  });

  const preprocessorOptions = {
    webpackOptions: webpackConfig,
    watchOptions: {},
  };
  on('file:preprocessor', webpack(preprocessorOptions));

  return config;
};

const mailpitUrl = 'http://localhost:8025/api/v1';

const searchEmailInMailpit = (
  subject,
  options = { retries: 40, delay: 500 }
) => {
  const { retries, delay } = options;
  const searchUrl = `${mailpitUrl}/search?query=subject:"${subject}"`;

  return fetch(searchUrl)
    .then((res) => (res.ok ? res.json() : false))
    .then((data) => {
      if (data && data.messages && data.messages.length > 0) {
        return data.messages.map((msg) => msg.ID);
      }

      if (retries > 0) {
        return new Promise((resolve) => {
          setTimeout(() => {
            resolve(
              searchEmailInMailpit(subject, { retries: retries - 1, delay })
            );
          }, delay);
        });
      }

      return [];
    })
    .catch(() => []);
};

const deleteEmailsFromMailpit = (emailIds) => {
  const deleteUrl = `${mailpitUrl}/messages`;
  return fetch(deleteUrl, {
    method: 'DELETE',
    body: JSON.stringify({ IDs: emailIds }),
  });
};

const deleteAllEmailsFromMailpit = () => deleteEmailsFromMailpit([]);
