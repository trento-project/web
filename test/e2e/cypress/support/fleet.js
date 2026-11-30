// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

// cy.fleet drives the barbecue fleet: fake SAP hosts that run the real
// trento-agent against this web (https://github.com/trento-project/barbecue).
// Each command returns when web shows its change, and yields the JSON that
// barbecue prints. It fails the test when barbecue refuses the command (exit 1)
// or when the fleet or web do not get there in time (exit 2).
//
// The expose values barbecue_binary, barbecue_project and barbecue_state_dir
// (cypress.config.js) tell which barbecue and which fleet to use.

// barbecue waits up to 50 s for web unless a command passes { wait: <seconds> }.
const DEFAULT_WAIT_SECONDS = 50;
// The CLI gets this much time on top of its wait before the task stops it.
const MARGIN_MS = 30000;
// Relative to the Cypress project root, where the task runs the CLI.
const CATALOG = 'barbecue/actions';
const SET_ACTION = 'cypress-fleet-set';

const EXIT_MEANINGS = {
  1: 'refused before any change',
  2: 'infrastructure error or timeout',
};

const failure = (commandLine, timeout, { exitCode, signal, stderr }) => {
  let how;
  if (exitCode !== null) {
    const meaning = EXIT_MEANINGS[exitCode];
    how = meaning
      ? `exited with ${exitCode} (${meaning})`
      : `exited with ${exitCode}`;
  } else if (signal) {
    how = `was stopped with ${signal} after ${timeout / 1000} s`;
  } else {
    how = 'did not run';
  }
  return new Error(`${commandLine} ${how}:\n${stderr.trim()}`);
};

const waitArgs = (wait) => (wait === undefined ? [] : [`--wait=${wait}s`]);

const barbecue = (args, { wait } = {}) => {
  const binary = Cypress.expose('barbecue_binary');
  const stateDir = Cypress.expose('barbecue_state_dir');
  const fullArgs = [
    ...args,
    '--project',
    Cypress.expose('barbecue_project'),
    '--json',
  ];
  const commandLine = [binary, ...fullArgs].join(' ');
  const timeout = (wait ?? DEFAULT_WAIT_SECONDS) * 1000 + MARGIN_MS;

  Cypress.log({ name: 'fleet', message: args.join(' ') });
  return cy
    .task(
      'barbecue',
      {
        binary,
        args: fullArgs,
        env: stateDir ? { BARBECUE_STATE_DIR: stateDir } : {},
        timeout,
      },
      { log: false, timeout: timeout + 5000 }
    )
    .then((result) => {
      if (result.exitCode !== 0) throw failure(commandLine, timeout, result);
      try {
        return JSON.parse(result.stdout);
      } catch {
        throw new Error(`${commandLine} printed no JSON:\n${result.stdout}`);
      }
    });
};

const paramArgs = (params) =>
  Object.entries(params).flatMap(([key, value]) => {
    if (!['string', 'number', 'boolean'].includes(typeof value)) {
      throw new Error(
        `cy.fleet.act: the parameter ${key} must be a string, a number or a boolean`
      );
    }
    return ['--param', `${key}=${value}`];
  });

// One host name or agent ID, or a list of them.
const hostArgs = (command, hosts) => {
  const names = [hosts].flat();
  if (names.length === 0) {
    throw new Error(`cy.fleet.${command}: no host given`);
  }
  return names;
};

export const fleet = {
  // Puts the fleet back to the scenario of the stack.
  reset: ({ wait } = {}) => barbecue(['reset', ...waitArgs(wait)], { wait }),

  // Runs a named action of test/e2e/barbecue/actions/ or of barbecue's
  // library, for example cy.fleet.act('saptune-solution', { host, solution }).
  act: (name, params = {}, { wait } = {}) =>
    barbecue(
      [
        'act',
        name,
        ...paramArgs(params),
        '--catalog',
        CATALOG,
        ...waitArgs(wait),
      ],
      { wait }
    ),

  // Stops the agents of the hosts (host names or agent IDs), and returns when
  // web shows none of them with a passing heartbeat.
  stopAgent: (hosts) =>
    barbecue(['agent', 'stop', ...hostArgs('stopAgent', hosts)]),

  // Starts the agents of the hosts again, and returns when web shows each of
  // them with a passing heartbeat.
  startAgent: (hosts) =>
    barbecue(['agent', 'start', ...hostArgs('startAgent', hosts)]),

  // Sets one value of the fleet model, for a state that no action covers yet.
  set: (path, value, { wait } = {}) =>
    cy
      .task(
        'writeFleetCatalog',
        {
          name: SET_ACTION,
          content: JSON.stringify({ [SET_ACTION]: [{ set: { path, value } }] }),
        },
        { log: false }
      )
      .then((file) =>
        barbecue(['act', SET_ACTION, '--catalog', file, ...waitArgs(wait)], {
          wait,
        })
      ),
};
