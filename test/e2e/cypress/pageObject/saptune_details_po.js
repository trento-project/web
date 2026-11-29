// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export * from './base_po.js';
import * as basePage from './base_po.js';

// Test data
import { saptuneDetailsData } from '../fixtures/saptune-details/saptune_details_data';

const { hostname, hostID, packageVersion, configuredVersion } =
  saptuneDetailsData;

const { saptuneServiceStatus, sapconfServiceStatus, tunedServiceStatus } =
  saptuneDetailsData;

const {
  appliedNotes,
  appliedSolutions,
  enabledNotes,
  enabledSolutions,
  stagingState,
  stagingNotes,
  stagingSolution,
} = saptuneDetailsData;

// Selectors
const notFoundContainer = 'div[class="py-4"]';
const saptunePackageVersion = 'div:contains("Package") + div span span';
const saptuneConfiguredVersion =
  'div div[class*="bold"]:contains("Configured Version") + div span';
const saptuneTuningStatus = 'div:contains("Tuning") + div span';
const saptuneService =
  'div[class*="bold"]:contains("saptune.service") + div span';
const sapConf = 'div[class*="bold"]:contains("sapconf.service") + div span';
const tunedService = 'div[class*="bold"]:contains("tuned.service") + div span';
const enabledSolutionSelector =
  'div div[class*="bold"]:contains("Enabled Solution") + div span span';
const saptuneAppliedSolution =
  'div div[class*="bold"]:contains("Applied Solution") + div span span';
const saptuneEnabledNotes =
  'div div[class*="bold"]:contains("Enabled Notes") + div span';
const saptuneAppliedNotes =
  'div div[class*="bold"]:contains("Applied Notes") + div span';
const saptuneStagingState =
  'div div[class*="bold"]:contains("Staging") + div span span';
const saptuneStagingNotes =
  'div div[class*="bold"]:contains("Staged Notes") + div span span';
const saptuneStagingSolution =
  'div div[class*="bold"]:contains("Staged Solution") + div span span';

// UI Interactions
export const visit = () => basePage.visit(`hosts/${hostID}/saptune`);

// UI Validations
export const saptuneNotFoundLabelIsDisplayed = () =>
  cy.get(notFoundContainer).should('have.text', 'Saptune Details Not Found');

export const hasExpectedPackageVersion = () =>
  cy.get(saptunePackageVersion).should('have.text', packageVersion);

export const hasExpectedConfiguredVersion = () =>
  cy.get(saptuneConfiguredVersion).should('have.text', configuredVersion);

export const hasExpectedTuning = () =>
  cy.get(saptuneTuningStatus).first().should('have.text', 'No tuning');

export const hasExpectedServiceStatus = () =>
  cy.get(saptuneService).first().should('have.text', saptuneServiceStatus);

export const hasExpectedSapConf = () =>
  cy.get(sapConf).first().should('have.text', sapconfServiceStatus);

export const hasExpectedTunedService = () =>
  cy.get(tunedService).first().should('have.text', tunedServiceStatus);

export const hasExpectedEnabledSolution = () =>
  cy.get(enabledSolutionSelector).first().should('have.text', enabledSolutions);

export const hasExpectedAppliedSolution = () =>
  cy.get(saptuneAppliedSolution).should('have.text', appliedSolutions);

export const hasExpectedEnabledNotes = () =>
  cy.get(saptuneEnabledNotes).should('have.text', enabledNotes);

export const hasExpectedAppliedNotes = () =>
  cy.get(saptuneAppliedNotes).should('have.text', appliedNotes);

export const hasExpectedStagingState = () =>
  cy.get(saptuneStagingState).should('have.text', stagingState);

export const hasExpectedStagingNotes = () =>
  cy.get(saptuneStagingNotes).should('have.text', stagingNotes);

export const hasExpectedStagingSolution = () =>
  cy.get(saptuneStagingSolution).should('have.text', stagingSolution);

// API
export const loadSaptuneUnsupportedScenario = () =>
  cy.fleet.act('hosts-saptune-unsupported', { host: hostname });

export const loadSaptuneUninstalledScenario = () =>
  cy.fleet.act('hosts-saptune-uninstalled', { host: hostname });

export const loadSaptuneNotTunedScenario = () =>
  cy.fleet.act('hosts-saptune-netweaver', {
    host: hostname,
    tuning_state: 'not tuned',
  });

export const loadSaptuneCompliantScenario = () =>
  cy.fleet.act('hosts-saptune-netweaver', {
    host: hostname,
    tuning_state: 'compliant',
  });

export const loadSaptunePassingScenario = () =>
  loadSaptuneCompliantScenario().then(() =>
    cy.fleet.act('hosts-saptune-services-disabled', { host: hostname })
  );
