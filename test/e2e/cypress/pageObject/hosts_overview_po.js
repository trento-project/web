// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export * from './base_po';
import * as basePage from './base_po';

import { capitalize } from 'lodash';

// Test data
const sapSystemHostToDeregister = {
  id: '7269ee51-5007-5849-aaa7-7c4a98b0c9ce',
  name: 'vmnwdev01',
  sid: 'NWD',
};

const sapSystemHostsToDeregister = {
  sid: 'NWD',
  movedHostId: 'fb2c6b8a-9915-5969-a6b7-8b5a42de1971',
  movedHostname: 'vmnwdev02',
  initialHostId: '7269ee51-5007-5849-aaa7-7c4a98b0c9ce',
  initialHostname: 'vmnwdev01',
};

const hostToDeregister = 'vmhdbdev01';
const hostWithoutSap = 'vmdrbddev01';
const hostWithSap = 'vmhdbprd01';

import { availableHosts } from '../fixtures/hosts-overview/available_hosts';

const url = '/hosts';

// Selectors
const hostNameCell = '.tn-hostname';
const currentPaginationDetails =
  'div[data-testid="pagination"] span:contains("Showing")';
const nextPageSelector = '[aria-label="next-page"]';

const hostCountWithWarning = 'p:contains("Warning") + p';
const hostCountWithCritical = 'p:contains("Critical") + p';
const hostCountWithPassing = 'p:contains("Passing") + p';

const hostToDeregisterCleanupButton = `tr:contains("${hostToDeregister}") td:contains("Clean up")`;
const cleanupButtons = 'tbody tr button:contains("Clean up")';
const heartbeatFailingToaster = `p:contains("The host ${hostToDeregister} heartbeat is failing.")`;
const deregisterHostModalTitle = `div:contains("Clean up data discovered by agent on host ${hostToDeregister}")`;
const cleanupConfirmationButton = `${deregisterHostModalTitle} button:contains("Clean up")`;
const sapSystemToDeregister = `a:contains("${sapSystemHostToDeregister.sid}")`;
const initialHostName = `a:contains("${sapSystemHostsToDeregister.initialHostname}")`;
const addTagButton = 'span:contains("Add Tag")';
const removeTag1Button =
  'span[class*="leading-5"]:contains("tag1") span[aria-hidden="true"]';
const sidTableHeader = 'thead th:contains("SID")';
const clusterTableHeader = 'thead th:contains("Cluster")';
const tableRow = 'tbody tr';

// UI Interactions

export const visit = (params) => {
  cy.intercept('/api/v1/hosts').as('hostsEndpoint');
  basePage.visit(url, params);
  return basePage.waitForRequest('hostsEndpoint');
};

export const validateUrl = () => basePage.validateUrl(url);

export const selectHostnameFilter = (hostname) =>
  basePage.selectFilter('Hostname', hostname);

export const hostsListedAre = (amount) =>
  cy.get(hostNameCell).should('have.length', amount);

export const clickNextPageButton = () => cy.get(nextPageSelector).click();

export const addTagToHost = () => {
  const host = _getHostToDeregisterData(hostToDeregister);
  return basePage.addTagByColumnValue(host.name, host.tag);
};

export const clickCleanupOnHostToDeregister = () =>
  cy.get(hostToDeregisterCleanupButton).click();

export const clickCleanupConfirmationButton = () =>
  cy.get(cleanupConfirmationButton).click();

// UI Validations

export const hostsIsHighglightedInSidebar = () =>
  cy.get(basePage.navigation.hosts).should('have.attr', 'aria-current', 'page');

export const expectedPaginationIsDisplayed = (expectedPaginationDetails) =>
  cy
    .get(currentPaginationDetails)
    .should('have.text', expectedPaginationDetails);

export const nextPageButtonIsDisabled = () =>
  cy.get(nextPageSelector).should('be.disabled');

export const everyLinkGoesToExpectedHostDetailsPage = () =>
  cy.wrap(availableHosts.slice(0, 10)).each((host) => {
    const expectedHref = `${url}/${host.id}`;
    cy.get(`a[href*="${host.id}"]`).click();
    basePage.validateUrl(expectedHref);
    return basePage.goBack().then(() => basePage.validateUrl(url));
  });

export const everyClusterLinkGoesToExpectedClusterDetailsPage = () => {
  const hostsWithCluster = availableHosts
    .slice(0, 10)
    .map((host, rowIndex) => ({ host, rowIndex }))
    .filter(({ host }) => host.clusterId);

  return cy
    .get(clusterTableHeader)
    .invoke('index')
    .then((clusterColumnIndex) =>
      cy.wrap(hostsWithCluster).each(({ host, rowIndex }) => {
        const expectedHref = `/clusters/${host.clusterId}`;
        const clusterLinkSelector = `tbody tr:nth-child(${
          rowIndex + 1
        }) td:nth-child(${clusterColumnIndex + 1}) a[href="${expectedHref}"]`;
        cy.get(clusterLinkSelector).click();
        basePage.validateUrl(expectedHref);
        return basePage.goBack().then(() => basePage.validateUrl(url));
      })
    );
};

export const everySapSystemLinkGoesToExpectedSapSystemDetailsPage = () => {
  const hostsWithSapSystem = availableHosts
    .slice(0, 10)
    .map((host, rowIndex) => ({ host, rowIndex }))
    .filter(({ host }) => host.sapSystemSid);

  return cy
    .get(sidTableHeader)
    .invoke('index')
    .then((sidColumnIndex) =>
      cy.wrap(hostsWithSapSystem).each(({ host, rowIndex }) => {
        const expectedHref = `/databases/${host.sapSystemId}`;
        const sapSystemLinkSelector = `${tableRow}:nth-child(${
          rowIndex + 1
        }) td:nth-child(${sidColumnIndex + 1}) a[href="${expectedHref}"]`;
        cy.get(sapSystemLinkSelector).click();
        basePage.validateUrl(expectedHref);
        return basePage.goBack().then(() => basePage.validateUrl(url));
      })
    );
};

export const expectedWarningHostCountIsDisplayed = (amount) =>
  cy.get(hostCountWithWarning).should('have.text', amount);

export const expectedCriticalHostCountIsDisplayed = (amount) =>
  cy.get(hostCountWithCritical, { timeout: 20000 }).should('have.text', amount);

export const expectedPassingHostCountIsDisplayed = (amount) =>
  cy.get(hostCountWithPassing).should('have.text', amount);

const getHealthIconWithState = (state, name = /health/i) =>
  cy
    .findAllByRole('img', { name: name })
    .filter(`[data-health-state="${state}"]`);

export const expectedAmountOfCriticalIconsIsDisplayed = (amount) =>
  getHealthIconWithState('critical')
    .should('have.text', amount)
    .should('have.length', amount);

export const expectedAmountOfWarningIconsIsDisplayed = (amount) =>
  getHealthIconWithState('warning').should('have.length', amount);

export const expectedAmountOfPassingIconsIsDisplayed = (amount) =>
  getHealthIconWithState('passing').should('have.length', amount);

export const expectedAmountOfStaleIconsIsDisplayed = (
  amount,
  timeout = 20000
) =>
  cy
    .findAllByRole('img', { name: /health/i })
    .filter('[data-stale]', { timeout })
    .should('have.length', amount);

export const allVisibleRowsAreMarkedStale = () =>
  cy
    .findAllByRole('row', { timeout: 20000 })
    .filter(':not(:has(th))')
    .should(($rows) =>
      $rows.each((index, $row) => expect($row).to.have.class('bg-gray-100'))
    );

export const allVisibleRowsAreMarkedInSync = () =>
  cy
    .findAllByRole('row')
    .filter(':not(:has(th))')
    .should(($rows) =>
      $rows.each((index, $row) => expect($row).not.to.have.class('bg-gray-100'))
    );

const _hostHasExpectedStatus = (host, status) =>
  cy
    .get(`tr:contains("${host}") td:nth-child(2) svg`)
    .should('have.class', status);

export const hostWithSapHasExpectedStatus = () =>
  _hostHasExpectedStatus(hostWithoutSap, 'fill-jungle-green-500');

export const hostWithoutSapHasExpectedStatus = () =>
  _hostHasExpectedStatus(hostWithSap, 'fill-yellow-500');

export const hostWithSaptuneNotCompliantHasExpectedStatus = () =>
  _hostHasExpectedStatus(hostWithSap, 'fill-red-500');

export const hostWithSaptuneNotTunedHasExpectedStatus = () =>
  _hostHasExpectedStatus(hostWithSap, 'fill-yellow-500');

export const hostWithSaptuneCompliantHasExpectedStatus = () =>
  _hostHasExpectedStatus(hostWithSap, 'fill-jungle-green-500');

export const cleanupButtonIsNotDisplayedForHostSendingHeartbeat = () =>
  cy.get(hostToDeregisterCleanupButton).should('not.exist');

export const cleanupButtonIsDisplayedForHostNotSendingHeartbeat = () =>
  cy
    .get(hostToDeregisterCleanupButton, { timeout: 20000 })
    .should('be.visible');

export const expectedAmountOfCleanupButtonsIsDisplayed = (amount) =>
  cy
    .get(cleanupButtons, {
      timeout: 20000,
    })
    .should('have.length', amount);

export const heartbeatFailingToasterIsDisplayed = () =>
  cy.get(heartbeatFailingToaster, { timeout: 20000 }).should('be.visible');

export const deregisterModalTitleIsDisplayed = () =>
  cy.get(deregisterHostModalTitle).should('be.visible');

export const deregisteredHostIsNotVisible = () => {
  const host = _getHostToDeregisterData();
  return cy.get(`#host-${host.id}`).should('not.exist');
};

export const restoredHostIsDisplayed = () => {
  const host = _getHostToDeregisterData();
  return cy.get(`#host-${host.id}`, { timeout: 20000 }).should('be.visible');
};

export const tagOfRestoredHostIsDisplayed = () => {
  const host = _getHostToDeregisterData();
  return cy
    .get(`tr:contains("${host.name}") td:contains("${host.tag}")`)
    .should('be.visible');
};

export const sapSystemHasExpectedAmountOfHosts = (expectedHosts) =>
  cy.get(sapSystemToDeregister).should('have.length', expectedHosts);

export const deregisteredSapSystemIsNotDisplayed = () =>
  cy.get(sapSystemToDeregister).should('not.exist');

export const initialHostNameIsDisplayed = () =>
  cy.get(initialHostName).should('be.visible');

export const initialHostNameIsNotDisplayed = () =>
  cy.get(initialHostName).should('not.exist');

export const addTagButtonIsDisabled = () =>
  cy.get(addTagButton).should('have.class', 'opacity-50');

export const removeTag1ButtonIsDisabled = () =>
  cy.get(removeTag1Button).should('have.class', 'opacity-50');

export const addTagButtonIsEnabled = () =>
  cy.get(addTagButton).should('not.have.class', 'opacity-50');

export const removeTag1ButtonIsEnabled = () =>
  cy.get(removeTag1Button).should('not.have.class', 'opacity-50');

export const cleanupButtonsAreDisabled = () =>
  cy.get(cleanupButtons).should('be.disabled');

export const cleanupButtonsAreEnabled = () =>
  cy.get(cleanupButtons).should('not.be.disabled');

// Table Validation

export const hostsTableContentsAreTheExpected = () => {
  const expectedValuesArray = availableHosts.slice(0, 10);
  return cy.wrap(expectedValuesArray).each((rowExpectedValues, rowIndex) => {
    _getTableHeaders().then((headers) =>
      cy.wrap(headers.slice(2, 8)).each((header) => {
        const attributeName = _processAttributeName(header);
        let expectedValue = rowExpectedValues[attributeName];
        return _validateCell(header, rowIndex, expectedValue);
      })
    );
  });
};

const _getTableHeaders = () =>
  cy.get('thead th').then((headers) => {
    const headerTexts = [...headers].map((header) => header.textContent.trim());
    return cy.wrap(headerTexts);
  });

const _processAttributeName = (attributeHeaderName) => {
  const splittedAttribute = attributeHeaderName.toLowerCase().split(' ');
  if (splittedAttribute.length === 2)
    return splittedAttribute[0] + capitalize(splittedAttribute[1]);
  else if (splittedAttribute[0] === 'hostname') return 'name';
  else if (splittedAttribute[0] === 'ip') return 'ipAddresses';
  else if (splittedAttribute[0] === 'cluster') return 'clusterName';
  else if (splittedAttribute[0] === 'sid') return 'sapSystemSid';
  else return splittedAttribute;
};

const _validateCell = (header, rowIndex, expectedValue) => {
  const tableHeaderSelector = `thead th:contains("${header}")`;
  const tableRowSelector = `tbody tr`;

  return cy
    .get(tableHeaderSelector)
    .invoke('index')
    .then((i) => {
      const isPropertyArray = Array.isArray(expectedValue);
      if (isPropertyArray) {
        return cy
          .wrap(expectedValue)
          .each((value) =>
            cy
              .get(tableRowSelector)
              .eq(rowIndex)
              .find('td')
              .eq(i)
              .should('contain', value)
          );
      } else {
        return cy
          .get(tableRowSelector)
          .eq(rowIndex)
          .find('td')
          .eq(i)
          .should('contain', expectedValue);
      }
    });
};

// Helpers
const _getHostToDeregisterData = () => {
  const foundHost = availableHosts.find(
    (host) => host.name === hostToDeregister
  );
  return {
    name: foundHost.name,
    id: foundHost.id,
    tag: 'tag1',
  };
};

// API
export const startAgentHeartbeat = () => {
  const hostToDeregister = _getHostToDeregisterData();
  return cy.fleet.startAgent(hostToDeregister.name);
};

export const stopAgentHeartbeat = () => {
  const hostToDeregister = _getHostToDeregisterData();
  return cy.fleet.stopAgent(hostToDeregister.name);
};

// The hosts of the first page of the list. Their agents stop and start together.
const _firstPageHostNames = () =>
  availableHosts.slice(0, 10).map(({ name }) => name);

export const startAgentsHeartbeat = () =>
  cy.wrap(_firstPageHostNames()).each((name) => cy.fleet.startAgent(name));

export const stopAgentsHeartbeat = () =>
  cy.wrap(_firstPageHostNames()).each((name) => cy.fleet.stopAgent(name));

export const loadHostWithoutSaptune = () =>
  cy.fleet.act('hosts-saptune-uninstalled', { host: hostWithoutSap });

export const loadHostWithSaptuneNotTuned = () =>
  cy.fleet.act('hosts-saptune-without-solution', { host: hostWithoutSap });

export const loadHostWithSapWithoutSaptune = () =>
  cy.fleet.act('hosts-saptune-uninstalled', { host: hostWithSap });

export const loadHostWithSapWithSaptuneUnsupported = () =>
  cy.fleet.act('hosts-saptune-unsupported', { host: hostWithSap });

export const loadHostWithSaptuneScenario = (scenario) =>
  cy.fleet.act('hosts-saptune-netweaver', {
    host: hostWithSap,
    tuning_state: scenario.replace('-', ' '),
  });

// The agent of the host is running again. The host is back in web, with the
// data of the fleet.
export const apiRestoreCleanedUpHost = () => startAgentHeartbeat();

export const apiDeregisterHost = () => {
  const { id } = _getHostToDeregisterData();
  return basePage.apiDeregisterHost(id);
};

const apiRemoveTagByHostId = (hostId, tagId) =>
  basePage.apiLogin().then(({ accessToken }) =>
    cy.request({
      url: `/api/v1/hosts/${hostId}/tags/${tagId}`,
      method: 'DELETE',
      auth: { bearer: accessToken },
    })
  );

export const apiDeleteAllHostsTags = () =>
  apiGetHosts()
    .then((response) => {
      const hostsTags = getHostTags(response.body);
      return cy
        .wrap(Object.entries(hostsTags))
        .each(([clusterId, tags]) =>
          cy.wrap(tags).each((tag) => apiRemoveTagByHostId(clusterId, tag))
        );
    })
    .then(() => basePage.refresh());

const apiGetHosts = () =>
  basePage.apiLogin().then(({ accessToken }) => {
    const url = '/api/v1/hosts';
    return cy
      .request({
        method: 'GET',
        url: url,
        auth: {
          bearer: accessToken,
        },
      })
      .then((response) => response);
  });

const getHostTags = (jsonData) => {
  const clusterTags = {};
  jsonData.forEach((cluster) => {
    if (cluster.tags && cluster.tags.length > 0) {
      clusterTags[cluster.id] = cluster.tags.map((tag) => tag.value);
    }
  });

  return clusterTags;
};

const sapSystemHostNames = ['vmnwdev01', 'vmnwdev02', 'vmnwdev03', 'vmnwdev04'];

// The agents of the SAP system stop first. Otherwise the agent of the host
// registers it again within seconds, and the other hosts report the system
// again at every cycle.
const _stopAgentsAndDeregisterHost = ({ id }) => {
  cy.wrap(sapSystemHostNames).each((name) => cy.fleet.stopAgent(name));
  return basePage.apiDeregisterHost(id);
};

export const restoreSapSystem = () =>
  cy.wrap(sapSystemHostNames).each((name) => cy.fleet.startAgent(name));

export const apiDeregisterSapSystemHost = () =>
  _stopAgentsAndDeregisterHost(sapSystemHostToDeregister);

export const loadSapSystemsOverviewMovedScenario = () =>
  cy.fleet.act('hosts-sap-instance-move', {
    sid: sapSystemHostsToDeregister.sid,
    instance: 'ASCS00',
    virtual_host: 'sapnwdas',
    from: sapSystemHostsToDeregister.initialHostname,
    to: sapSystemHostsToDeregister.movedHostname,
  });

export const resetFleet = () => cy.fleet.reset();

export const apiDeregisterMovedHost = () =>
  _stopAgentsAndDeregisterHost({
    id: sapSystemHostsToDeregister.movedHostId,
  });

export const apiDeregisterInitialHostId = () =>
  _stopAgentsAndDeregisterHost({
    id: sapSystemHostsToDeregister.initialHostId,
  });

export const apiSetTag = () => {
  const host = _getHostToDeregisterData(hostToDeregister);
  return basePage.apiSetTag('hosts', host.id, host.tag);
};

export const apiCreateUserWithHostTagsAbility = () =>
  basePage.apiCreateUserWithAbilities([{ name: 'all', resource: 'host_tags' }]);

export const apiCreateUserWithHostCleanupAbility = () =>
  basePage.apiCreateUserWithAbilities([{ name: 'cleanup', resource: 'host' }]);
