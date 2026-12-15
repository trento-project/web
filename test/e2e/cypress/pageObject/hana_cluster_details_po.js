// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export * from './base_po.js';
import * as basePage from './base_po.js';

import { capitalize } from 'lodash';

// Test data
import {
  checksExecutionCompletedFactory,
  catalogCheckFactory,
} from '@lib/test-utils/factories';

import {
  availableHanaCluster,
  availableHanaClusterCostOpt,
  availableAngiCluster,
} from '../fixtures/hana-cluster-details/available_hana_cluster.js';

import { apiRequestChecksExecution } from './clusters_overview_po.js';
import { firstCheck } from './checks_customization_po.js';

const lastExecution = checksExecutionCompletedFactory.build({
  group_id: availableHanaCluster.id,
  passing_count: 5,
  warning_count: 3,
  critical_count: 1,
});

const hostToDeregister = {
  name: 'vmhdbprd02',
  id: 'b767b3e9-e802-587e-a442-541d093b86b9',
  sid: 'WDF',
};

const catalog = catalogCheckFactory.buildList(5);

const clusterStates = {
  idle: { displayedText: 'Idle', icon: 'jungle-green' },
  stopped: { displayedText: 'Stopped', icon: 'gray' },
  'transition-engine': { displayedText: 'Transition Engine', icon: 'red' },
  'policy-engine': { displayedText: 'Policy Engine', icon: 'yellow' },
};

//Attributes

const url = '/clusters';
const wandaUrl = Cypress.expose('wandaUrl');
const catalogEndpointAlias = 'catalog';
const lastExecutionEndpointAlias = 'lastExecution';
const getChecksEndpointAlias = 'getChecks';
const checksScheduleUrl = `/api/v1/clusters/${availableHanaCluster.id}/checks/schedule`;

// Selectors

const providerLabel = 'div[class*="text-lg"]:contains("Provider") + div';
const clusterSid = 'div[class*="text-lg"]:contains("SID") + div a';
const clusterTypeLabel = 'div[class*="text-lg"]:contains("Cluster type") + div';
const architectureInfoLabel =
  'div[class*="text-lg"]:contains("Cluster type") + div svg';
const logReplicationModeLabel =
  'div[class*="text-lg"]:contains("HANA log replication") + div';
const fencingTypeLabel = 'div[class*="text-lg"]:contains("Fencing type") + div';
const hanaSecondarySyncStateLabel =
  'div[class*="text-lg"]:contains("HANA secondary sync state") + div';
const maintenanceModeLabel =
  'div[class*="text-lg"]:contains("Cluster maintenance") + div span';
const hanaLogOperationModeLabel =
  'div[class*="text-lg"]:contains("HANA log operation mode") + div';

const cibLastWrittenLabel =
  'div[class*="text-lg"]:contains("CIB last written") + div';

const passingChecksButton = 'div[role="button"]:contains("Passing")';
const warningChecksButton = 'div[role="button"]:contains("Warning")';
const criticalChecksButton = 'div[role="button"]:contains("Critical")';

const passingChecksValue =
  'div[class*="flex w-full"]:contains("Passing") + div';
const warningChecksValue =
  'div[class*="flex w-full"]:contains("Warning") + div';
const criticalChecksValue =
  'div[class*="flex w-full"]:contains("Critical") + div';

const actionNotAuthorizedTooltip =
  'span:contains("You are not authorized for this action")';

const checkSelectionButton = 'button:contains("Check Settings")';
const startExecutionButton = 'button:contains("Start Execution")';
const saveChecksSelectionButton = 'button:contains("Save Checks Selection")';
const checkCategorySwitch = 'button[class*="check-switch"]';
const checkResultRows = 'tr[class*="check-result-row"]';
const checkSettingsWarningMessage = 'div[class*="bg-yellow"] span';
const checkResultsButton = 'button:contains("Results")';
const corosyncCheckCategory =
  'div[aria-label*="accordion-header"]:contains("Corosync")';
const corosyncTokenTimeoutSettings =
  'div[class="sm:flex"]:contains("Corosync token timeout is set to expected value") + div svg';
const checkInputExpectedValue = 'input[name*="expected"]';
const checkName = (checkNameText) =>
  `div[aria-label="accordion-header"] h3:contains("${checkNameText}")`;
const resourcesTable = 'tbody:eq(2)';
const resourcesRowCollapsibleCell = `${resourcesTable} td[aria-label="collapsible-icon-cell"]`;
const clusterStateLabel = 'span:contains("State:")';
const clusterStateBadge = `${clusterStateLabel} svg`;

const stalenessBannerName =
  /An agent in one of the cluster hosts is not reporting since/;

const checksExecutionsCard =
  'div:has(> div > h2:contains("Cluster Check Executions"))';
const checksFrequency = `${checksExecutionsCard} [aria-label="checks-frequency"]`;
const checksFrequencySource = `${checksExecutionsCard} [aria-label="checks-frequency-source"]`;
const checksFrequencyEditButton = `${checksExecutionsCard} button:contains("Edit Settings")`;
const checksFrequencyModal = 'div[id*="headlessui-dialog-panel"]';
const checksFrequencyValueDropdown = basePage.getSelectControlValue(
  '[aria-label="checks-frequency-value"]'
);
const checksFrequencyUnitDropdown = basePage.getSelectControlValue(
  '[aria-label="checks-frequency-unit"]'
);
const checksFrequencySaveButton = `${checksFrequencyModal} button:contains("Save Settings")`;
const checksFrequencyResetButton = `${checksFrequencyModal} button:contains("Reset to System Settings")`;

// UI Interactions

export const visit = (clusterId = '') => basePage.visit(`${url}/${clusterId}`);

export const waitForInitialEndpoints = () => {
  basePage.waitForRequest(lastExecutionEndpointAlias);
  return basePage.waitForRequest(catalogEndpointAlias);
};

export const apiSelectChecks = () =>
  basePage.apiSelectChecks(availableHanaCluster.id, [firstCheck.id]);

export const apiRequestExecution = () =>
  apiRequestChecksExecution(availableHanaCluster.id);

export const visitAvailableHanaCluster = (wait = true) =>
  visit(availableHanaCluster.id, wait);

export const visitAvailableHanaClusterCostOpt = () =>
  visit(availableHanaClusterCostOpt.id);

export const visitHanaAngiCluster = () => visit(availableAngiCluster.id);

export const clickStartExecutionButton = (force = true) =>
  cy.get(startExecutionButton).click({ force: force });

export const clickStartExecutionButtonWithoutForce = () =>
  clickStartExecutionButton(false);

export const clickAllUncheckedCategorySwitches = () =>
  cy.get(checkCategorySwitch).each((switchButton) =>
    cy
      .wrap(switchButton)
      .invoke('attr', 'aria-checked')
      .then((value) => {
        if (value === 'false') cy.wrap(switchButton).click();
      })
  );

export const mouseOverArchitectureInfo = () =>
  cy.get(architectureInfoLabel).trigger('mouseover');

export const mouseOverClusterHealth = () =>
  cy.findByRole('img', { name: /cluster health/i }).trigger('mouseover');

export const mouseOverStartExecutionButton = () =>
  cy.get(startExecutionButton).trigger('mouseover', { force: true });

export const clickPassingChecksButton = () =>
  cy.get(passingChecksButton).click();

export const clickWarningChecksButton = () =>
  cy.get(warningChecksButton).click();

export const clickCriticalChecksButton = () =>
  cy.get(criticalChecksButton).click();

export const clickCheckSelectionButton = () =>
  cy.get(checkSelectionButton).click();

export const clickSaveChecksSelectionButton = () =>
  cy.get(saveChecksSelectionButton).click();

export const clickCheckResultsButton = () => cy.get(checkResultsButton).click();

export const clickCorosyncCheckCategory = () =>
  cy.get(corosyncCheckCategory).click();

export const clickCorosyncTokenTimeoutCheckSettings = () =>
  cy.get(corosyncTokenTimeoutSettings).click();

export const expandGroupedResources = () =>
  cy.get(resourcesRowCollapsibleCell).click({ multiple: true });

export const visitAvailableHanaClusterSettings = () =>
  visit(`${availableHanaCluster.id}/settings`);

export const clickChecksFrequencyEditButton = () =>
  cy.get(checksFrequencyEditButton).click();

export const selectChecksFrequency = (value, unit) => {
  basePage.selectFromDropdown(checksFrequencyUnitDropdown, unit);
  return basePage.selectFromDropdown(checksFrequencyValueDropdown, `${value}`);
};

export const clickChecksFrequencySaveButton = () =>
  cy.get(checksFrequencySaveButton).click();

export const clickChecksFrequencyResetButton = () =>
  cy.get(checksFrequencyResetButton).click();

// UI Validations
export const checkInputValueIsTheExpected = (value) =>
  cy.get(checkInputExpectedValue).should('have.value', value);

export const expectedWarningMessageIsDisplayed = (expectedWarningMessage) =>
  cy
    .get(checkSettingsWarningMessage)
    .should('have.text', expectedWarningMessage);

export const expectedResultRowsAreDisplayed = () =>
  basePage.waitForRequest(lastExecutionEndpointAlias).then(
    ({
      response: {
        body: { check_results },
      },
    }) => {
      const amountOfChecks = check_results.length;
      return cy.get(checkResultRows).should('have.length', amountOfChecks);
    }
  );

export const expectedCheckIsDisplayed = (checkNameValue) =>
  cy.get(checkName(checkNameValue)).should('be.visible');

export const validateExpectedCheckResults = (expectedCheckResults) =>
  cy
    .wrap(expectedCheckResults)
    .each((result) =>
      cy
        .get(`td:contains("${result[0]}") + td + td svg`)
        .should(`have.class`, `${result[1]}`)
    );

const validateUrl = (path = '') => basePage.validateUrl(`${url}${path}`);

export const validateAvailableHanaClusterUrl = () =>
  validateUrl(`/${availableHanaCluster.id}`);

export const validateAvailableHanaClusterCostOptUrl = () =>
  validateUrl(`/${availableHanaClusterCostOpt.id}`);

export const expectedClusterNameIsDisplayedInHeader = () =>
  basePage.pageTitleIsCorrectlyDisplayed(availableHanaCluster.name);

export const expectedClusterHealthIsDisplayedInHeader = () => {
  cy.findByRole('img', { name: /cluster health/i }).as('pageHealthIcon');
  basePage.healthIconIsCorrectlyDisplayed(
    '@pageHealthIcon',
    availableHanaCluster.health
  );
};

export const criticalClusterHealthIsDisplayedInHeader = () => {
  cy.findByRole('img', { name: /cluster health/i }).as('pageHealthIcon');
  basePage.healthIconIsCorrectlyDisplayed('@pageHealthIcon', 'critical');
};

export const expectedProviderIsDisplayed = (clusterType) => {
  const provider = getPropertyFromClusterType(clusterType, 'provider');
  return cy.get(providerLabel).should('have.text', provider);
};

export const hasExpectedSidAndHrefAttribute = (clusterType) => {
  const systemId = getPropertyFromClusterType(clusterType, 'systemID');
  return cy
    .get(clusterSid)
    .should('have.attr', 'href', `/databases/${systemId}`);
};

export const hasExpectedSidsAndHrefAttributes = () =>
  cy
    .get(clusterSid)
    .each((sid, index) =>
      cy
        .wrap(sid)
        .should(
          'have.attr',
          'href',
          `/databases/${availableHanaClusterCostOpt.systemID[index]}`
        )
    );

export const hasExpectedClusterType = (clusterType) => {
  const clusterTypeProperty = getPropertyFromClusterType(
    clusterType,
    'clusterType'
  );
  return cy.get(clusterTypeLabel).should('contain', clusterTypeProperty);
};

export const architectureTooltipIsDisplayed = (clusterType) => {
  const architectureType = getPropertyFromClusterType(
    clusterType,
    'architectureType'
  );
  const architectureTypeLabel = `span:contains("${architectureType}")`;
  return cy.get(architectureTypeLabel).should('be.visible');
};

export const healthTooltipIsDisplayed = () => {
  // checks are executed in the suite setup only when wanda runs in demo mode
  const checksAssertion =
    Cypress.expose('wanda_mode') === 'demo' ? 'contain' : 'not.contain';
  const checksExecutionTimeout = 30000;

  return cy
    .get('.rc-tooltip', { timeout: checksExecutionTimeout })
    .should('be.visible')
    .and('contain', 'System Replication Status')
    .and('contain', 'Overall SBD Device Health')
    .and(checksAssertion, 'Overall Checks Results');
};

export const expectedReplicationModeIsDisplayed = (clusterType) => {
  const replicationMode = getPropertyFromClusterType(
    clusterType,
    'hanaSystemReplicationMode'
  );
  return cy.get(logReplicationModeLabel).should('have.text', replicationMode);
};

export const expectedFencingTypeIsDisplayed = (clusterType) => {
  const fencingType = getPropertyFromClusterType(clusterType, 'fencingType');
  return cy.get(fencingTypeLabel).should('have.text', fencingType);
};

export const expectedHanaSecondarySyncStateIsDisplayed = (clusterType) => {
  const hanaSecondarySyncState = getPropertyFromClusterType(
    clusterType,
    'hanaSecondarySyncState'
  );
  return cy
    .get(hanaSecondarySyncStateLabel)
    .should('contain', hanaSecondarySyncState);
};

export const expectedMaintenanceModeIsDisplayed = (clusterType) => {
  const maintenanceMode = getPropertyFromClusterType(
    clusterType,
    'maintenanceMode'
  );
  return cy
    .get(maintenanceModeLabel)
    .should('have.text', capitalize(maintenanceMode.toString()));
};

export const expectedHanaLogOperationModeIsDisplayed = (clusterType) => {
  const hanaSystemReplicationOperationMode = getPropertyFromClusterType(
    clusterType,
    'hanaSystemReplicationOperationMode'
  );
  return cy
    .get(hanaLogOperationModeLabel)
    .should('have.text', hanaSystemReplicationOperationMode);
};

export const expectedCibLastWrittenValueIsDisplayed = (clusterType) => {
  const cibLastWritten = getPropertyFromClusterType(
    clusterType,
    'cibLastWritten'
  );
  return cy.get(cibLastWrittenLabel).should('have.text', cibLastWritten);
};

export const expectedPassingChecksCountIsDisplayed = () =>
  cy.get(passingChecksValue).should('have.text', lastExecution.passing_count);

export const expectedWarningChecksCountIsDisplayed = () =>
  cy.get(warningChecksValue).should('have.text', lastExecution.warning_count);

export const expectedCriticalChecksCountIsDisplayed = () =>
  cy.get(criticalChecksValue).should('have.text', lastExecution.critical_count);

export const allExpectedVirtualIPsAreDisplayed = () => {
  const virtualIps = getHostsProperty('virtualIps');
  return cy
    .wrap(virtualIps)
    .each(({ siteName, virtualIp }) =>
      cy
        .get(`.tn-site-details-${siteName} tbody td`)
        .eq(4)
        .should('contain', virtualIp)
    );
};

export const allExpectedIndexServerRolesAreDisplayed = () => {
  const indexServerRoles = getHostsProperty('indexserver_actual_role');
  return cy
    .wrap(indexServerRoles)
    .each(({ siteName, indexserver_actual_role }) =>
      cy
        .get(`.tn-site-details-${siteName} tbody td`)
        .eq(2)
        .should('have.text', capitalize(indexserver_actual_role))
    );
};

export const allExpectedNameServerRolesAreDisplayed = () => {
  const nameServerRoles = getHostsProperty('nameserver_actual_role');
  return cy
    .wrap(nameServerRoles)
    .each(({ siteName, nameserver_actual_role }) =>
      cy
        .get(`.tn-site-details-${siteName} tbody td`)
        .eq(1)
        .should('have.text', capitalize(nameserver_actual_role))
    );
};

export const allExpectedStatusesAreDisplayed = () => {
  const hostsStatuses = getHostsProperty('status');
  return cy
    .wrap(hostsStatuses)
    .each(({ siteName, status }) =>
      cy
        .get(`.tn-site-details-${siteName} tbody td svg`)
        .should('have.class', status)
    );
};

export const allExpectedIPsAreDisplayed = () => {
  const ips = getHostsProperty('ips');
  return cy
    .wrap(ips)
    .each(({ siteName, ip }) =>
      cy
        .get(`.tn-site-details-${siteName} tbody td`)
        .eq(3)
        .should('contain', ip)
    );
};

export const expectedSiteStatesAreDisplayed = () =>
  cy
    .wrap(availableHanaCluster.sites)
    .each((site) =>
      cy
        .get(`.tn-site-details-${site.name} h3 + span`)
        .should('have.text', site.state)
    );

export const expectedSiteNamesAreDisplayed = () =>
  cy
    .wrap(availableHanaCluster.sites)
    .each((site) =>
      cy.get(`.tn-site-details-${site.name} h3`).should('have.text', site.name)
    );

export const expectedSrHealthStatesAreDisplayed = () =>
  cy
    .wrap(availableHanaCluster.sites)
    .each((site) =>
      cy
        .get(`.tn-site-details-${site.name} svg`)
        .should('have.class', site.srHealthState)
    );

export const expectedResourcesDisplayed = () =>
  cy.wrap(availableHanaCluster.resources).each((resource, index) => {
    cy.get(`${resourcesTable} tr:nth-child(${index + 1}) td`)
      .eq(0)
      .should('contain', resource.failCount);
    cy.get(`${resourcesTable} tr:nth-child(${index + 1}) td`)
      .eq(1)
      .should('contain', resource.id);
    cy.get(`${resourcesTable} tr:nth-child(${index + 1}) td`)
      .eq(2)
      .should('contain', resource.node);
    cy.get(`${resourcesTable} tr:nth-child(${index + 1}) td`)
      .eq(3)
      .should('contain', resource.role);
    cy.get(`${resourcesTable} tr:nth-child(${index + 1}) td`)
      .eq(4)
      .should('contain', resource.status);
    cy.get(`${resourcesTable} tr:nth-child(${index + 1}) td`)
      .eq(5)
      .should('contain', resource.managed);
    return cy
      .get(`${resourcesTable} tr:nth-child(${index + 1}) td`)
      .eq(6)
      .should('contain', resource.type);
  });

export const expectedClusterStateIsDisplayed = (state) => {
  const { displayedText, icon } = clusterStates[state];
  cy.get(clusterStateLabel).contains(displayedText);
  return cy
    .get(clusterStateBadge)
    .invoke('attr', 'class')
    .then((classAttr) => {
      expect(classAttr).to.contain(icon);
    });
};

export const sbdClusterHasExpectedNameAndStatus = (overrides = []) => {
  const sbd = availableHanaCluster.sbd.map((sbd_item, i) => ({
    ...sbd_item,
    ...overrides[i],
  }));
  cy.wrap(sbd).each((item) =>
    cy
      .get('.tn-sbd-details')
      .contains(item.deviceName)
      .children()
      .contains(item.status)
  );
};

export const passingChecksUrlIsTheExpected = () =>
  validateUrl(`/${availableHanaCluster.id}/executions/last?health=passing`);

export const warningChecksUrlIsTheExpected = () =>
  validateUrl(`/${availableHanaCluster.id}/executions/last?health=warning`);

export const criticalChecksUrlIsTheExpected = () =>
  validateUrl(`/${availableHanaCluster.id}/executions/last?health=critical`);

export const availableHanaClusterCostOpHeaderIsDisplayed = () =>
  basePage.pageTitleIsCorrectlyDisplayed(availableHanaClusterCostOpt.name);

export const availableHanaAngiHeaderIsDisplayed = () =>
  basePage.pageTitleIsCorrectlyDisplayed(availableAngiCluster.name);

export const bothHanaCostOptSidsAreDisplayed = () =>
  cy
    .wrap(availableHanaClusterCostOpt.sids)
    .each((sid) =>
      cy
        .get(`td:contains("${availableHanaClusterCostOpt.name}") + td`)
        .should('contain', sid)
    );

export const saveChecksSelectionButtonIsDisabled = () =>
  cy.get(saveChecksSelectionButton).should('be.disabled');

export const saveChecksSelectionButtonIsDisplayed = () =>
  cy.get(saveChecksSelectionButton).should('be.visible');

export const hanaAngiClusterSitesAreDisplayed = () =>
  cy
    .wrap(availableAngiCluster.sites)
    .each((site) =>
      cy
        .get(`.tn-site-details-${site.name} h3 + span`)
        .should('have.text', site.state)
    );

export const hanaAngiSitesHaveExpectedStateAfterFailover = () => {
  const site1 = availableAngiCluster.sites[0];
  const site2 = availableAngiCluster.sites[1];
  cy.get(`.tn-site-details-${site1.name} h3 + span`).should(
    'have.text',
    'Failed'
  );
  return cy
    .get(`.tn-site-details-${site2.name} h3 + span`)
    .should('have.text', site1.state);
};

export const linkToDeregisteredHostIsNotAvailable = () =>
  cy
    .get(
      `div[class*="tn-site-details-${hostToDeregister.sid}"] tbody td span:contains("${hostToDeregister.name}")`
    )
    .should('not.have.attr', 'href');

export const linkToDeregisteredHostIsAvailable = () =>
  cy
    .get(
      `div[class*="tn-site-details-${hostToDeregister.sid}"] tbody td a:contains("${hostToDeregister.name}")`,
      { timeout: 20000 }
    )
    .should('have.attr', 'href');

export const startExecutionButtonIsDisabled = () =>
  cy.get(startExecutionButton).should('be.disabled');

export const notAuthorizedTooltipIsDisplayed = () =>
  cy.get(actionNotAuthorizedTooltip).should('be.visible');

export const notAuthorizedTooltipIsNotDisplayed = () =>
  cy.get(actionNotAuthorizedTooltip).should('not.exist');

export const hanaClusterHealthIsMarkedAsStale = () => {
  cy.findByRole('img', { name: /cluster health/i }).as('pageHealthIcon');
  basePage.healthIconIsMarkedStale('@pageHealthIcon');
};

export const hanaClusterHealthIsMarkedInSync = () => {
  cy.findByRole('img', { name: /cluster health/i }).as('pageHealthIcon');
  basePage.healthIconIsMarkedInSync('@pageHealthIcon');
};

export const hanaClusterStaleBannerIsDisplayed = (timeout = 20000) =>
  cy
    .findByRole('alert', { name: stalenessBannerName, timeout })
    .should('be.visible');

export const hanaClusterStaleBannerIsNotDisplayed = () =>
  cy.findByRole('alert', { name: stalenessBannerName }).should('not.exist');

export const checksFrequencyIsTheExpected = (frequency, source) => {
  cy.get(checksFrequency).should('have.text', frequency);
  return cy.get(checksFrequencySource).should('have.text', source);
};

export const checksFrequencySettingsModalIsNotDisplayed = () =>
  cy.get(checksFrequencyModal).should('not.exist');

export const checksFrequencyEditButtonIsEnabled = () =>
  cy.get(checksFrequencyEditButton).should('be.enabled');

export const checksFrequencyEditButtonIsDisabled = () =>
  cy.get(checksFrequencyEditButton).should('be.disabled');

// API

export const interceptGetChecks = () =>
  cy
    .intercept('GET', `${wandaUrl}/api/v1/groups/*/checks?*`)
    .as(getChecksEndpointAlias);

export const waitForGetChecksEndpoint = () =>
  basePage.waitForRequest(getChecksEndpointAlias);

export const interceptLastExecutionRequestMocked = () => {
  const lastExecutionURL = `${wandaUrl}/api/v2/checks/groups/**/executions/last`;
  return cy
    .intercept(lastExecutionURL, {
      body: lastExecution,
    })
    .as(lastExecutionEndpointAlias);
};

export const interceptLastExecutionRequest = () => {
  const lastExecutionURL = `${wandaUrl}/api/v2/checks/groups/**/executions/last`;
  return cy.intercept(lastExecutionURL).as(lastExecutionEndpointAlias);
};

export const interceptCatalogRequestMocked = () => {
  const catalogURL = `${wandaUrl}/api/v3/checks/catalog*`;
  return cy
    .intercept(catalogURL, { body: { items: catalog } })
    .as(catalogEndpointAlias);
};

export const apiDeregisterWdfHost = () =>
  basePage.apiDeregisterHost(hostToDeregister.id);

export const apiRestoreWdfHost = () =>
  basePage.loadScenario(`host-${hostToDeregister.name}-restore`);

export const apiCreateUserWithChecksExecutionAbility = () =>
  basePage.apiCreateUserWithAbilities([
    {
      name: 'all',
      resource: 'cluster_checks_execution',
    },
  ]);

export const apiCreateUserWithChecksSelectionAbility = () =>
  basePage.apiCreateUserWithAbilities([
    {
      name: 'all',
      resource: 'cluster_checks_selection',
    },
  ]);

export const deregisterHanaClusterCostOptHosts = () =>
  cy
    .wrap(availableHanaClusterCostOpt.hosts)
    .each(({ id }) => basePage.apiDeregisterHost(id));

export const deregisterAngiClusterCostOptHosts = () =>
  cy
    .wrap(availableAngiCluster.hosts)
    .each(({ id }) => basePage.apiDeregisterHost(id));

export const startHanaClusterAgentsHeartbeat = () =>
  basePage.startAgentsHeartbeat(availableHanaCluster.hosts.map(({ id }) => id));

export const startHanaClusterAgentHeartbeat = () =>
  basePage.startAgentsHeartbeat([availableHanaCluster.hosts[1].id]);

export const stopHanaClusterAgentHeartbeat = () =>
  basePage.stopAgentsHeartbeat([availableHanaCluster.hosts[1].id]);

export const apiDeleteChecksSchedule = () =>
  basePage.apiLogin().then(({ accessToken }) =>
    cy.request({
      url: checksScheduleUrl,
      method: 'DELETE',
      auth: { bearer: accessToken },
    })
  );

export const apiCreateUserWithChecksFrequencyAbility = () =>
  basePage.apiCreateUserWithAbilities([
    { name: 'all', resource: 'cluster_checks_frequency' },
  ]);

// Helpers

const getHostsProperty = (property) => {
  const result = [];
  availableHanaCluster.sites.forEach((site) => {
    site.hosts.forEach((host) => {
      const isPropertyArray = Array.isArray(host[property]);
      if (isPropertyArray) {
        host[property].forEach((value) => {
          const propertySingular = property.slice(0, -1);
          result.push({ siteName: site.name, [propertySingular]: value });
        });
      } else {
        result.push({ siteName: site.name, [property]: host[property] });
      }
    });
  });
  return result;
};

const getPropertyFromClusterType = (clusterType, property) => {
  const clusterMap = {
    hana: availableHanaCluster,
    hanaCostOpt: availableHanaClusterCostOpt,
    angi: availableAngiCluster,
  };
  const cluster = clusterMap[clusterType];
  if (!cluster) {
    const customValueToCheck = clusterType;
    return customValueToCheck;
  }
  return cluster[property];
};
