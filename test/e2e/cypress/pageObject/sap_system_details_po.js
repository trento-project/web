// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export * from './base_po.js';
import * as basePage from './base_po.js';

// Test data

import {
  selectedSystem,
  attachedHosts,
  attachedDatabaseInstances,
  healthMap,
} from '../fixtures/sap-system-details/selected_system';

const hostToDeregister = {
  name: 'vmnwdev02',
  id: 'fb2c6b8a-9915-5969-a6b7-8b5a42de1971',
  features: 'ENQREP',
};

// The fleet hosts of the instances that the tests change.
const additionalApplicationServerFleet = {
  host: 'vmnwdev04',
  sid: 'NWD',
  instance: 'D02',
};

const databaseSecondaryFleet = {
  host: 'vmhdbdev02',
  sid: 'HDD',
  instance: 'HDB10',
};

const messageServerHost = 'vmnwdev01';

// Selectors

const sapSystemName = 'div[class="font-bold"]:contains("Name") + div span';
const sapSystemType = 'div[class="font-bold"]:contains("Type") + div';
const sapSystemEnsaVersion =
  'div[class="font-bold"]:contains("ENSA version") + div';
const sapSystemDatabase = 'div[class="font-bold"]:contains("Database") + div';
const sapSystemDatabaseTenant =
  'div[class="font-bold"]:contains("Tenant") + div';
const notFoundLabel = 'div:contains("Not Found")';
const thirdRowStatusCellSelector =
  'div[class="mt-16"]:contains("Layout") table tbody tr:eq(2) td:eq(0)';
const hostToDeregisterName = `td a:contains("${hostToDeregister.name}")`;
const hostToDeregisterFeatures = `td:contains("${hostToDeregister.features}")`;
const cleanUpButton = 'button:contains("Clean up")';
const sapSystemsRows = 'div[class="mt-16"]:contains("Layout") table tbody tr';
const layoutTableHostRow = (hostName) =>
  `div[class="mt-16"]:contains("Layout") tr:has(td:contains("${hostName}"))`;
const hostsTableHostRow = (hostName) =>
  `div[class="mt-8"]:contains("Hosts") tr:has(td:contains("${hostName}"))`;
const stalenessBannerName =
  /An agent in one of the SAP system hosts is not reporting since/;

// UI Interactions

export const visit = () => {
  cy.intercept('/api/v1/hosts').as('hostsEndpoint');
  basePage.visit(`/sap_systems/${selectedSystem.Id}`);
  return cy.wait('@hostsEndpoint');
};
export const visitNonExistentSapSystem = () =>
  basePage.visit('/sap_systems/other', '', { failOnStatusCode: false });

export const mouseOverSystemHealth = () =>
  cy.findByRole('img', { name: /system health/i }).trigger('mouseover');

// UI Validations

export const validatePageUrl = (systemId = selectedSystem.Id) =>
  basePage.validateUrl(`/sap_systems/${systemId}`);

export const pageTitleHealthIsCorrectlyDisplayed = (
  health = selectedSystem.Health
) => {
  cy.findByRole('img', { name: /system health/i }).as('pageHealthIcon');
  basePage.healthIconIsCorrectlyDisplayed('@pageHealthIcon', health);
};

export const healthTooltipIsDisplayed = () => {
  const healthDetailsLabels = ['Overall Instance Status', 'Database Health'];

  return cy.wrap(healthDetailsLabels).each((label) => {
    cy.get('.rc-tooltip').should('be.visible').and('contain', label);
  });
};

export const sapSystemHasExpectedName = () =>
  cy.get(sapSystemName).should('have.text', selectedSystem.Sid);

export const sapSystemHasExpectedType = () =>
  cy.get(sapSystemType).should('have.text', selectedSystem.Type);

export const sapSystemHasExpectedEnsaVersion = () =>
  cy.get(sapSystemEnsaVersion).should('have.text', selectedSystem.EnsaVersion);

export const sapSystemHasExpectedDatabase = () =>
  cy.get(sapSystemDatabase).should('have.text', selectedSystem.Database);

export const sapSystemHasExpectedDatabaseHealth = (
  health = selectedSystem.DatabaseHealth
) => {
  cy.findByRole('img', { name: /database health/i }).as('healthIcon');
  basePage.healthIconIsCorrectlyDisplayed('@healthIcon', health);
};

export const sapSystemHasExpectedDatabaseTenant = () =>
  cy
    .get(sapSystemDatabaseTenant)
    .should('have.text', selectedSystem.DatabaseTenant);

export const notFoundLabelIsDisplayed = () =>
  cy.get(notFoundLabel).should('be.visible');

export const layoutTableShowsExpectedData = () =>
  cy.wrap(selectedSystem.Hosts).each((instance, index) => {
    const keys = Object.keys(instance);
    return cy.wrap(keys).each((key, i) => {
      const tableCellSelector = `div[class="mt-16"]:contains("Layout") table tbody tr:eq(${index}) td:eq(${i})`;
      const rawExpectedValue = instance[key];
      const expectedValue = _getFormattedExpectedValue(key, rawExpectedValue);
      cy.get(tableCellSelector).should('have.text', expectedValue);

      if (key === 'Status') {
        cy.get(`${tableCellSelector} svg`)
          .should('have.class', healthMap[instance.Status])
          .trigger('mouseover');
        return cy.get(`span:contains("${instance.Status}")`).should('exist');
      }
    });
  });

const _getFormattedExpectedValue = (key, value) => {
  if (key === 'Features') return value.replaceAll('|', '');
  else if (key === 'Status') return '';
  else return value;
};

export const shouldDisplayExpectedStatusChanges = () =>
  cy.wrap(Object.entries(healthMap)).each(([state, health]) => {
    cy.fleet.act('sap-instance-status', {
      ...additionalApplicationServerFleet,
      status: state.toUpperCase(),
    });

    cy.get(`${thirdRowStatusCellSelector} svg`)
      .should('have.class', health)
      .trigger('mouseover');
    return cy.get(`span:contains("${state}")`).should('exist');
  });

export const eachHostHasTheExpectedLink = () =>
  cy.wrap(attachedHosts).each((host, index) => {
    const expectedHref = `/hosts/${host.AgentId}`;
    const tableCellSelector = `div[class="mt-8"]:contains("Hosts") table tbody tr:eq(${index}) td:eq(0) a`;
    cy.get(tableCellSelector).should('have.attr', 'href', expectedHref).click();
    basePage.validateUrl(expectedHref);
    basePage.goBack();
    return validatePageUrl();
  });

export const eachHostHasTheExpectedClusterLink = () =>
  cy.wrap(attachedHosts).each((host, index) => {
    if (!host.ClusterId) return;
    const expectedHref = `/clusters/${host.ClusterId}`;
    const tableCellSelector = `div[class="mt-8"]:contains("Hosts") table tbody tr:eq(${index}) td:eq(3) a`;
    cy.get(tableCellSelector).should('have.attr', 'href', expectedHref).click();
    basePage.validateUrl(expectedHref);
    basePage.goBack();
    return validatePageUrl();
  });

export const eachHostHasTheExpectedData = () =>
  cy.wrap(attachedHosts).each((host, index) => {
    const keys = Object.keys(host).filter(
      (key) => !['AgentId', 'ClusterId'].includes(key)
    );
    return cy.wrap(keys).each((key, rowIndex) => {
      const tableCellSelector = `div[class="mt-8"]:contains("Hosts") table tbody tr:eq(${index}) td:eq(${rowIndex})`;
      const expectedValue =
        key === 'Addresses' ? host[key].join('') : host[key];
      return cy.get(tableCellSelector).should('have.text', expectedValue);
    });
  });

// The host restores after its agent starts, so it gets more than the default time.
export const hostToDeregisterIsDisplayed = () => {
  cy.get(hostToDeregisterName, { timeout: 20000 }).should('be.visible');
  return cy
    .get(hostToDeregisterFeatures, { timeout: 20000 })
    .should('be.visible');
};
export const hostToDeregisterIsNotDisplayed = () => {
  cy.get(hostToDeregisterName).should('not.exist');
  return cy.get(hostToDeregisterFeatures).should('not.exist');
};

export const cleanUpButtonIsEnabled = () =>
  cy.get(cleanUpButton).should('be.enabled');

export const cleanUpButtonIsDisabled = () =>
  cy.get(cleanUpButton).should('be.disabled');

export const newSapSystemIsDisplayed = () => {
  cy.get(sapSystemsRows).should('have.length', 5);
  cy.get('div:contains("sapnwdaas1")').should('be.visible');
  return cy.get('div:contains("99")').should('be.visible');
};

export const sapSystemHealthIsMarkedAsStale = () => {
  cy.findByRole('img', { name: /system health/i }).as('pageHealthIcon');
  basePage.healthIconIsMarkedStale('@pageHealthIcon');
};

export const sapSystemHealthIsMarkedInSync = () => {
  cy.findByRole('img', { name: /system health/i }).as('pageHealthIcon');
  basePage.healthIconIsMarkedInSync('@pageHealthIcon');
};

export const sapSystemDatabaseHealthIsMarkedAsStale = () => {
  cy.findByRole('img', { name: /database health/i }).as('pageHealthIcon');
  basePage.healthIconIsMarkedStale('@pageHealthIcon');
};

export const sapSystemDatabaseHealthIsMarkedInSync = () => {
  cy.findByRole('img', { name: /database health/i }).as('healthIcon');
  basePage.healthIconIsMarkedInSync('@healthIcon');
};

export const sapSystemStaleBannerIsDisplayed = (timeout = 20000) =>
  cy
    .findByRole('alert', { name: stalenessBannerName, timeout })
    .should('be.visible');

export const sapSystemStaleBannerIsNotDisplayed = (timeout = 20000) =>
  cy
    .findByRole('alert', { name: stalenessBannerName, timeout })
    .should('not.exist');

export const sapSystemInstanceRowIsMarkedAsStale = () =>
  basePage.elementIsMarkedStale(
    layoutTableHostRow(selectedSystem.Hosts[1].Hostname)
  );

export const sapSystemInstanceRowIsMarkedInSync = () =>
  basePage.elementIsMarkedInSync(
    layoutTableHostRow(selectedSystem.Hosts[1].Hostname)
  );

export const hostRowIsMarkedAsStale = () =>
  basePage.elementIsMarkedStale(hostsTableHostRow(attachedHosts[1].Name));

export const hostRowIsMarkedInSync = () =>
  basePage.elementIsMarkedInSync(hostsTableHostRow(attachedHosts[1].Name));

// API

export const databaseInstanceReportsRedStatus = () =>
  cy.fleet.act('sap-instance-status', {
    ...databaseSecondaryFleet,
    status: 'RED',
  });

// Only the agent of the host reports its instance, so it stops before web
// deregisters the host.
export const apiDeregisterHost = () =>
  basePage.stopAgentsAndDeregisterHosts([hostToDeregister.id]);

export const restoreDeregisteredHost = () =>
  basePage.startAgentsAndWaitForHosts([hostToDeregister.id]);

export const markMessageServerAbsent = () =>
  cy.fleet.act('sap-instances-absent', { host: messageServerHost });

export const apiCreateUserWithApplicationCleanupAbility = () =>
  basePage.apiCreateUserWithAbilities([
    { name: 'cleanup', resource: 'application_instance' },
  ]);

export const loadNewSapSystem = () =>
  cy.fleet.act('sap-instance-add', {
    host: additionalApplicationServerFleet.host,
    sid: additionalApplicationServerFleet.sid,
    name: 'D99',
    number: '99',
    virtual_host: 'sapnwdaas1',
    features: 'ABAP|GATEWAY|ICMAN|IGS',
  });

export const startSapSystemAgent = () =>
  cy.fleet.startAgent(attachedHosts[1].AgentId);

export const stopSapSystemAgent = () =>
  cy.fleet.stopAgent(attachedHosts[1].AgentId);

export const startDatabaseAgent = () =>
  cy.fleet.startAgent(attachedDatabaseInstances[0].AgentId);

export const stopDatabaseAgent = () =>
  cy.fleet.stopAgent(attachedDatabaseInstances[0].AgentId);
