// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

// The Node side of cy.fleet (support/fleet.js). Cypress 16 has no cy.exec, so the
// barbecue CLI runs in a task.

import { execFile } from 'node:child_process';

const MAX_OUTPUT = 64 * 1024 * 1024;

// Runs the CLI without a shell, so parameter values need no quoting. It always
// resolves: cy.fleet decides what an exit code means.
const runBarbecue =
  (projectRoot) =>
  ({ binary, args, env = {}, timeout }) =>
    new Promise((resolve) => {
      execFile(
        binary,
        args,
        {
          cwd: projectRoot,
          env: { ...process.env, ...env },
          timeout,
          maxBuffer: MAX_OUTPUT,
        },
        (error, stdout, stderr) => {
          if (!error) {
            resolve({
              exitCode: 0,
              signal: null,
              timedOut: false,
              stdout,
              stderr,
            });
            return;
          }
          resolve({
            exitCode: typeof error.code === 'number' ? error.code : null,
            signal: error.signal ?? null,
            // execFile sets killed when it stopped the CLI itself, at the timeout.
            timedOut: error.killed === true,
            stdout,
            stderr: stderr || error.message,
          });
        }
      );
    });

export default (config) => ({
  barbecue: runBarbecue(config.projectRoot),
});
