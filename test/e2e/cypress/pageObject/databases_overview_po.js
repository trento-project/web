// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export * from './base_po.js';
import * as basePage from './base_po.js';

// Test Data
export const hdqDatabase = {
  sid: 'HDQ',
  instances: [
    {
      name: 'vmhdbqas01',
      id: '99cf8a3a-48d6-57a4-b302-6e4482227ab6',
      state: 'ACTIVE',
    },
    {
      name: 'vmhdbqas02',
      id: 'e0c182db-32ff-55c6-a9eb-2b82dd21bc8b',
      state: '',
    },
  ],
};

const nwqSystem = {
  sid: 'NWQ',
  ascsInstance: {
    id: '25677e37-fd33-5005-896c-9275b1284534',
  },
  hostIds: [
    '25677e37-fd33-5005-896c-9275b1284534', // vmnwqas01
    '3711ea88-9ccc-5b07-8f9d-042be449d72b', // vmnwqas02
    '098fc159-3ed6-58e7-91be-38fda8a833ea', // vmnwqas03
    '81e9b629-c1e7-538f-bff1-47d3a6580522', // vmnwqas04
  ],
};

const hddDatabase = {
  sid: 'HDD',
  instance: {
    instanceNumber: '10',
    row: 0,
  },
  agentId: '13e8c25c-3180-5a9a-95c8-51ec38e50cfc',
  primaryHost: 'vmhdbdev01',
};

// Selectors

const url = '/databases';

const sidLinks = `tbody a[href*="${url}/"]`;

const hdqDatabaseCell = `tr:contains("${hdqDatabase.sid}")`;
const hdqDatabaseRowCollapsibleCell = `${hdqDatabaseCell} > td[aria-label="collapsible-icon-cell"]`;

const hddDatabaseCell = `tr:contains("${hddDatabase.sid}")`;
const hddDatabaseRowCollapsibleCell = `${hddDatabaseCell} > td[aria-label="collapsible-icon-cell"]`;

const databaseInstance1 = `a:contains("${hdqDatabase.instances[0].name}")`;
const databaseInstance2 = `a:contains("${hdqDatabase.instances[1].name}")`;

const deletedSapSystemToaster = `p:contains("The SAP System ${nwqSystem.sid} has been deregistered.")`;

const tableGroupRows = '.table-row-group > div.table-row';

const cleanUpButtonModal =
  '#headlessui-portal-root button:contains("Clean up")';

const cleanUpButtons = 'button:contains("Clean up")';

const activePill = 'span:contains("ACTIVE")';

const getCleanUpButtonByIdAndInstanceIndex = (id, index) =>
  `tbody tr:contains("${id}") + tr div[class="table-row-group"] div[class*="table-row border-b"]:nth-child(${
    index + 1
  }) span:contains("Clean up")`;

const getHddDatabaseInstanceRow = (index) =>
  `${hddDatabaseCell} + tr div[class="table-row-group"] div[class*="table-row border-b"]:nth-child(${
    index + 1
  })`;

export const visit = (params) => {
  cy.intercept('/api/v1/databases').as('databasesRequest');
  basePage.visit(url, params);
  return basePage.waitForRequest('databasesRequest', { timeout: 10000 });
};

export const selectSidFilter = (sid) => basePage.selectFilter('SID', sid);

// UI Validations

export const databasesListedAre = (amount) =>
  cy.get(sidLinks).should('have.length', amount);

export const databaseIsDisplayed = (sid) =>
  cy.get(`td:contains("${sid}")`).should('be.visible');

export const hdqDatabaseIsNotDisplayed = () =>
  cy.get(hdqDatabaseCell).should('not.exist');

export const hdqDatabaseIsDisplayed = () =>
  cy.get(hdqDatabaseCell).should('be.visible');

export const hddDatabaseIsNotDisplayed = () =>
  cy.get(hddDatabaseCell).should('not.exist');

export const bothDatabaseInstancesAreDisplayed = () => {
  cy.get(databaseInstance1).should('be.visible');
  return cy.get(databaseInstance2).should('be.visible');
};

export const activePillIsDisplayedInTheRightHost = () =>
  cy.wrap(hdqDatabase.instances).each((instance) => {
    cy.get(`div.table-row:contains("${instance.name}")`).within(() => {
      const isHostActive = instance.state === 'ACTIVE';
      return cy
        .get(activePill)
        .should(isHostActive ? 'be.visible' : 'not.exist');
    });
  });

export const deletedSapSystemToasterIsDisplayed = () =>
  cy.get(deletedSapSystemToaster).should('be.visible');

export const databaseInstancesAreStillTheSame = () =>
  cy.get(tableGroupRows).should('have.length', 6);

export const cleanUpButtonIsEnabled = () =>
  cy.get(cleanUpButtons).should('be.enabled');

export const cleanUpButtonIsDisabled = () =>
  cy.get(cleanUpButtons).should('be.disabled');

export const cleanUpButtonIsDisplayed = () => {
  const cleanUpButtonSelector = getCleanUpButtonByIdAndInstanceIndex(
    hddDatabase.sid,
    hddDatabase.instance.row
  );

  return cy.get(cleanUpButtonSelector).should('be.visible', { timeout: 15000 });
};

export const cleanUpButtonIsNotDisplayed = () => {
  const cleanUpButtonSelector = getCleanUpButtonByIdAndInstanceIndex(
    hddDatabase.sid,
    hddDatabase.instance.row
  );

  return cy.get(cleanUpButtonSelector).should('not.exist', { timeout: 15000 });
};

export const hddDatabaseDataIsMarkedAsStale = () =>
  basePage.elementIsMarkedStale(hddDatabaseCell);

export const hddDatabaseDataIsMarkedInSync = () =>
  basePage.elementIsMarkedInSync(hddDatabaseCell);

export const hddDatabaseInstanceRowIsMarkedAsStale = () =>
  basePage.elementIsMarkedStale(
    getHddDatabaseInstanceRow(hddDatabase.instance.row)
  );

export const hddDatabaseInstanceRowIsMarkedInSync = () =>
  basePage.elementIsMarkedInSync(
    getHddDatabaseInstanceRow(hddDatabase.instance.row)
  );

// UI Interactions

export const expandHdqDatabaseRow = () =>
  cy.get(hdqDatabaseRowCollapsibleCell).click();

export const expandHddDatabaseRow = () =>
  cy.get(hddDatabaseRowCollapsibleCell).click();

export const clickCleanUpButton = () => {
  const cleanUpButtonSelector = getCleanUpButtonByIdAndInstanceIndex(
    hddDatabase.sid,
    hddDatabase.instance.row
  );
  return cy.get(cleanUpButtonSelector).click({ timeout: 15000 });
};

export const clickModalCleanUpButton = () => cy.get(cleanUpButtonModal).click();

// API Interactions
const hdqDatabaseHostIds = hdqDatabase.instances.map(({ id }) => id);

// Both hosts of the database stop first, as each running agent reports the
// database again. Then web deregisters the primary.
export const deregisterHdqDatabasePrimaryInstance = () => {
  basePage.stopAgentsAndWaitForCriticalHeartbeats(hdqDatabaseHostIds);
  return basePage.stopAgentsAndDeregisterHosts([hdqDatabase.instances[0].id]);
};

// Every host of the SAP system stops first, as each running agent reports the
// system again. Then web deregisters the host of the ASCS instance.
export const deregisterNwqSystemAscsInstance = () => {
  basePage.stopAgentsAndWaitForCriticalHeartbeats(nwqSystem.hostIds);
  return basePage.stopAgentsAndDeregisterHosts([nwqSystem.ascsInstance.id]);
};

// The agents of the database run, so its hosts are back in web.
export const restoreHdqDatabasePrimaryInstance = () =>
  basePage.startAgentsAndWaitForHosts(hdqDatabaseHostIds);

export const markHddDatabaseAsAbsent = () =>
  cy.fleet.act('sap-instances-absent', { host: hddDatabase.primaryHost });

export const markHddDatabaseAsPresent = () =>
  cy.fleet.act('sap-instances-present', { host: hddDatabase.primaryHost });

export const startHddDatabaseAgent = () =>
  cy.fleet.startAgent(hddDatabase.agentId);

export const stopHddDatabaseAgent = () =>
  cy.fleet.stopAgent(hddDatabase.agentId);

export const apiCreateUserWithDatabaseTagsAbilities = () =>
  basePage.apiCreateUserWithAbilities([
    { name: 'all', resource: 'database_tags' },
  ]);

export const apiCreateUserWithCleanupAbilities = () =>
  basePage.apiCreateUserWithAbilities([
    { name: 'cleanup', resource: 'database_instance' },
  ]);

const apiGetDatabases = () =>
  basePage.apiLogin().then(({ accessToken }) => {
    const url = '/api/v1/databases';
    return cy.request({
      method: 'GET',
      url: url,
      auth: {
        bearer: accessToken,
      },
    });
  });

export const apiRemoveAllDatabaseTags = () =>
  apiGetDatabases()
    .then((response) => {
      const databaseTags = basePage.getResourceTags(response.body);
      return cy
        .wrap(Object.entries(databaseTags))
        .each(([databaseId, tags]) =>
          cy.wrap(tags).each((tag) => apiRemoveTagByDatabaseId(databaseId, tag))
        );
    })
    .then(() => basePage.refresh());

const apiRemoveTagByDatabaseId = (databaseId, tagId) =>
  basePage.apiLogin().then(({ accessToken }) =>
    cy.request({
      url: `/api/v1/databases/${databaseId}/tags/${tagId}`,
      method: 'DELETE',
      auth: { bearer: accessToken },
    })
  );
