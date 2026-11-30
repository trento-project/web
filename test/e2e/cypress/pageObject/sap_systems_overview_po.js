// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export * from './base_po.js';
import * as basePage from './base_po.js';

// Test data
const url = '/sap_systems';

import {
  availableSAPSystems,
  availableJavaSystem,
  isHanaInstance,
  healthMap,
} from '../fixtures/sap-systems-overview/available_sap_systems';

const sapSystemNwd = {
  sid: 'NWD',
  id: '89c97509-84b9-5aeb-b635-b8ce2f2129d1',
  hostId: '9a3ec76a-dd4f-5013-9cf0-5eb4cf89898f',
  instanceNumber: '02',
  hostname: 'vmnwdev01',
  agentId: '9a3ec76a-dd4f-5013-9cf0-5eb4cf89898f',
  applicationInstance: {
    row: 1,
  },
  attachedDatabase: {
    sid: 'HDD',
    agentId: '13e8c25c-3180-5a9a-95c8-51ec38e50cfc',
    instance: {
      instanceNumber: '10',
      row: 0,
    },
  },
  messageserverInstance: {
    instanceNumber: '00',
  },
  appInstance: {
    instanceNumber: '01',
  },
  applicationInstances: [
    {
      name: 'vmnwdev03',
      id: '9a3ec76a-dd4f-5013-9cf0-5eb4cf89898f',
    },
    {
      name: 'vmnwdev04',
      id: '1b0e9297-97dd-55d6-9874-8efde4d84c90',
    },
  ],
  hostIds: [
    '7269ee51-5007-5849-aaa7-7c4a98b0c9ce', // vmnwdev01
    'fb2c6b8a-9915-5969-a6b7-8b5a42de1971', // vmnwdev02
    '9a3ec76a-dd4f-5013-9cf0-5eb4cf89898f', // vmnwdev03
    '1b0e9297-97dd-55d6-9874-8efde4d84c90', // vmnwdev04
  ],
};

const sapSystemNwp = {
  sid: 'NWP',
  hanaPrimary: {
    name: 'vmhdbprd01',
    id: '9cd46919-5f19-59aa-993e-cf3736c71053',
  },
  hostIds: [
    '116d49bd-85e1-5e59-b820-83f66db8800c', // vmnwprd01
    '4b30a6af-4b52-5bda-bccb-f2248a12c992', // vmnwprd02
    'a3297d85-5e8b-5ac5-b8a3-55eebc2b8d12', // vmnwprd03
    '0fc07435-7ee2-54ca-b0de-fb27ffdc5deb', // vmnwprd04
    '9cd46919-5f19-59aa-993e-cf3736c71053', // vmhdbprd01
    'b767b3e9-e802-587e-a442-541d093b86b9', // vmhdbprd02
  ],
};

const sapSystemNwq = {
  sid: 'NWQ',
  messageserverInstance: {
    name: 'vmnwqas01',
    id: '25677e37-fd33-5005-896c-9275b1284534',
  },
  hostIds: [
    '25677e37-fd33-5005-896c-9275b1284534', // vmnwqas01
    '3711ea88-9ccc-5b07-8f9d-042be449d72b', // vmnwqas02
    '098fc159-3ed6-58e7-91be-38fda8a833ea', // vmnwqas03
    '81e9b629-c1e7-538f-bff1-47d3a6580522', // vmnwqas04
  ],
};

// The hosts that sap-system-java-start adds to the fleet.
const javaSystemFleetHostIds = [
  'a18a203d-4f2f-4d21-b9a5-e300a9c5eeee', // vmnwjava01
  'f7a8969b-db9e-4162-b82a-d5cfafe1c4e9', // hanadb1
];

// The fleet hosts that run the NWD instances and the HDD primary instance.
const nwdFleet = {
  sid: 'NWD',
  messageServer: { host: 'vmnwdev01', instance: 'ASCS00' },
  enqueueReplicator: { host: 'vmnwdev02', instance: 'ERS10' },
  primaryApplicationServer: { host: 'vmnwdev03', instance: 'D01' },
  additionalApplicationServer: { host: 'vmnwdev04', instance: 'D02' },
};

const hddPrimaryFleet = { host: 'vmhdbdev01', sid: 'HDD', instance: 'HDB10' };

// The NWD instance that each status test changes: the instance in the
// application layer row of the test.
const nwdInstanceByStatus = {
  GREEN: nwdFleet.messageServer,
  YELLOW: nwdFleet.primaryApplicationServer,
  RED: nwdFleet.additionalApplicationServer,
  GRAY: nwdFleet.enqueueReplicator,
};

// A fleet host with a free SAPControl socket for the diagnostics agent.
const diagnosticsAgentFleet = { host: 'vmnwdev04', instance: 99 };

const instancesData = availableSAPSystems.flatMap((system) => system.instances);

// Selectors
const sapSystemsTableRows =
  'tbody > tr:has(> td[aria-label="collapsible-icon-cell"])';
const firstSystemApplicationLayerRows =
  'tbody tr:nth-child(odd):eq(0) + tr td div[class*="row-group"]:eq(0) div[class*="row border"]';
const cleanUpButton = 'button:contains("Clean up")';
const nwdInstance01CleanUpButton = `tbody tr:eq(0) + tr td div[class*="row-group"]:eq(0) div[class*="row border"]:eq(1) div[class*="cell"]:contains('Clean up')`;
const nwdInstance00CleanUpButton = `tbody tr:eq(0) + tr td div[class*="row-group"]:eq(0) div[class*="row border"]:eq(0) div[class*="cell"]:contains('Clean up')`;
const modalCleanUpConfirmationButton =
  'div[id*="headlessui-dialog-panel"] button:contains("Clean up")';
const addTagButton = 'span:contains("Add Tag")';
const existentEnv3Tag = '[data-test-id="tag-env3"]';
const instancesRowsSelector =
  'tr:nth-child(odd) + tr div[class*="row-group"] div[class*="row border"]';
const hanaClusterLinks = 'div[class*="cell"] a span:contains("hana")';
const instanceHostLinks = 'div[class*="cell"] a[href*="/host"]';
const systemToRemoveCollapsibleCell = `${sapSystemsTableRows}:eq(0) td[aria-label="collapsible-icon-cell"]`;
const nwdSystemCell = `tr:contains("${sapSystemNwd.sid}")`;
const nwdSystemRowCollapsibleCell = `tr:contains('${sapSystemNwd.sid}') > td[aria-label="collapsible-icon-cell"]`;
const pageTitle = 'h1:contains("SAP Systems")';
const sidLinks = `tbody a[href*="${url}/"]`;

const getNwdApplicationInstanceRow = (index) =>
  `${nwdSystemCell} + tr div[class="table-row-group"]:eq(0) div[class*="table-row border-b"]:nth-child(${
    index + 1
  })`;

const getNwdDatabaseInstanceRow = (index) =>
  `${nwdSystemCell} + tr div[class="table-row-group"]:eq(1) div[class*="table-row border-b"]:nth-child(${
    index + 1
  })`;

// UI Interactions
export const visit = (params) => {
  // wait for both SAP systems and databases as the view needs information
  // from both endpoints
  cy.intercept('/api/v1/sap_systems').as('sapSystemsRequest');
  cy.intercept('/api/v1/databases').as('databasesRequest');
  basePage.visit(url, params);
  basePage.waitForRequest('sapSystemsRequest', { timeout: 10000 });
  return basePage.waitForRequest('databasesRequest', { timeout: 10000 });
};

export const selectSidFilter = (sid) => basePage.selectFilter('SID', sid);

export const tagSapSystems = () =>
  cy
    .wrap(availableSAPSystems)
    .each(({ sid, tag }) => basePage.addTagByColumnValue(sid, tag));

export const expandSystemToRemove = () =>
  cy.get(systemToRemoveCollapsibleCell).click();

export const expandNwdSapSystem = () =>
  cy.get(nwdSystemRowCollapsibleCell).click();

export const clickNwdInstance01CleanUpButton = () =>
  cy.get(nwdInstance01CleanUpButton).click();

export const clickNwdInstance00CleanUpButton = () =>
  cy.get(nwdInstance00CleanUpButton).click();

export const clickCleanUpModalConfirmationButton = () =>
  cy.get(modalCleanUpConfirmationButton).click();

const clickAllRows = () => {
  const expandTableElement = 'td svg[class*="cursor"]';
  return cy.get(expandTableElement).each((cell, index) => {
    if (cell.hasClass('closed')) cy.wrap(cell).click();
    else cy.log(`Row ${index} is already expanded`);
    tableRowIsVisible(index);
  });
};

const tableRowIsVisible = (index) =>
  cy
    .get('tr[class*="bg-gray-100"]')
    .eq(index)
    .should('have.css', 'display', 'table-row', { timeout: 10000 });

// UI Validations
export const nwdInstance01CleanUpButtonIsVisible = () =>
  cy.get(nwdInstance01CleanUpButton).should('be.visible');

export const nwdInstance01CleanUpButtonIsNotVisible = () =>
  cy.get(nwdInstance01CleanUpButton).should('not.exist');

export const validateUrl = (_url = url) => basePage.validateUrl(_url);

export const sapSystemsListedAre = (amount) =>
  cy.get(sidLinks).should('have.length', amount);

export const systemApplicationLayerRowsAreTheExpected = (amount) =>
  cy.get(firstSystemApplicationLayerRows).should('have.length', amount);

export const movedSystemIsNotDisplayed = () =>
  cy.get(`td:contains('${sapSystemNwd.hostname}')`).should('not.exist');

export const expectedSidsAreDisplayed = () =>
  cy
    .wrap(availableSAPSystems)
    .each(({ sid: sid }) =>
      cy.get(`td:contains('${sid}')`).should('be.visible')
    );

export const eachSystemHasItsExpectedWorkingLink = () =>
  cy.wrap(availableSAPSystems).each(({ sid, id }) => {
    cy.get(`td:contains("${sid}")`).should('be.visible').click();
    basePage.validateUrl(`${url}/${id}`);
    basePage.goBack();
    validateUrl();
    pageTitleIsCorrectlyDisplayed();
    return cy.get(sapSystemsTableRows).should('be.visible');
  });

export const eachSystemHasExpectedHealth = () =>
  cy.wrap(availableSAPSystems).each(({ health: health }, index) => {
    const healthClass = healthMap[health];
    const healthCellSelector = `tbody tr:nth-child(odd):eq(${index}) td:eq(1) svg`;
    return cy.get(healthCellSelector).should('have.class', healthClass);
  });

export const eachAttachedDatabaseDetailsAreTheExpected = () => {
  const tableCell = (rowIndex, columnIndex) =>
    `tbody tr:nth-child(odd):eq(${rowIndex}) td:eq(${columnIndex})`;

  return cy
    .wrap(availableSAPSystems)
    .each(({ attachedDatabase: attachedDatabase, type: type }, rowIndex) => {
      cy.get(tableCell(rowIndex, 3)).should('have.text', attachedDatabase.sid);
      cy.get(tableCell(rowIndex, 4)).should(
        'have.text',
        attachedDatabase.tenant
      );
      cy.get(tableCell(rowIndex, 5)).should('have.text', type);
      return cy
        .get(tableCell(rowIndex, 6))
        .should('have.text', attachedDatabase.dbAddress);
    });
};

export const sapSystemNwdIsDisplayed = () =>
  cy
    .get(`td:contains('${sapSystemNwd.sid}')`, { timeout: 15000 })
    .should('be.visible');

export const sapSystemNwdIsNotDisplayed = () =>
  cy
    .get(`td:contains('${sapSystemNwd.sid}')`, { timeout: 15000 })
    .should('not.exist');

export const nwpSystemIsDisplayed = () =>
  cy.get(`td:contains('${sapSystemNwp.sid}')`).should('be.visible');

export const nwqSystemIsNotDisplayed = () =>
  cy
    .get(`td:contains('${sapSystemNwq.sid}')`, { timeout: 15000 })
    .should('not.exist');

export const nwqSystemIsDisplayed = () =>
  cy.get(`td:contains('${sapSystemNwq.sid}')`).should('be.visible');

export const nwpSystemIsNotDisplayed = () =>
  cy
    .get(`td:contains('${sapSystemNwp.sid}')`, { timeout: 15000 })
    .should('not.exist');

export const eachSystemHasItsDatabaseWorkingLink = () =>
  cy
    .wrap(availableSAPSystems)
    .each(({ attachedDatabase: attachedDatabase }, index) => {
      const databaseSidLink = `tbody > tr:nth-child(odd):eq(${index}) td:contains("${attachedDatabase.sid}") a`;
      cy.get(databaseSidLink).should('be.visible').click();
      validateUrl(`/databases/${attachedDatabase.id}`);
      basePage.goBack();
      validateUrl();
      pageTitleIsCorrectlyDisplayed();
      return cy.get(sapSystemsTableRows).should('be.visible');
    });

const validateInstanceRowData = (instance, rowIndex) => {
  const currentRow = `${instancesRowsSelector}:eq(${rowIndex})`;

  const isHana = isHanaInstance(instance);

  const columnIndexOffset = isHana ? 1 : 0;

  const statusBadgeSelector = `${currentRow} div[class*="cell"]:eq(0) svg`;
  const instanceNumberSelector = `${currentRow} div[class*="cell"]:eq(1)`;
  const featuresSelector = `${currentRow} div[class*="cell"]:eq(2)`;
  const hanaInstanceSelector = `${currentRow} div[class*="cell"]:eq(3)`;
  const clusterNameSelector = `${currentRow} div[class*="cell"]:eq(${
    3 + columnIndexOffset
  })`;
  const hostnameSelector = `${currentRow} div[class*="cell"]:eq(${
    4 + columnIndexOffset
  })`;

  const statusBadgeExpectedClass = healthMap[instance.status];
  cy.get(statusBadgeSelector).should('have.class', statusBadgeExpectedClass);

  const expectedInstanceNumber = instance.instanceNumber;
  cy.get(instanceNumberSelector).should('have.text', expectedInstanceNumber);

  const expectedFeatures = instance.features.replaceAll('|', '');
  cy.get(featuresSelector).should('have.text', expectedFeatures);

  if (isHana) {
    const expectedValue = `${instance.systemReplication} ${instance.systemReplicationStatus}`;
    cy.get(hanaInstanceSelector).should('have.text', expectedValue);
  }

  const clusterNameExpected =
    instance.clusterName === '' ? 'not available' : instance.clusterName;
  cy.get(clusterNameSelector).should('have.text', clusterNameExpected);

  const hostnameExpected = instance.hostname;
  return cy.get(hostnameSelector).should('have.text', hostnameExpected);
};

export const instanceDataIsTheExpected = () => {
  clickAllRows();
  return cy
    .wrap(instancesData)
    .each((instance, rowIndex) => validateInstanceRowData(instance, rowIndex));
};

const pageTitleIsCorrectlyDisplayed = () =>
  cy.get(pageTitle).should('be.visible');

export const eachHanaInstanceHasItsClusterWorkingLink = () => {
  const hanaInstances = instancesData.filter(
    (instance) => instance.clusterID !== ''
  );
  return cy.wrap(hanaInstances).each((hanaInstance, index) => {
    clickAllRows();
    cy.get(hanaClusterLinks).eq(index).should('be.visible').click();
    validateUrl(`/clusters/${hanaInstance.clusterID}`);
    basePage.goBack();
    validateUrl();
    pageTitleIsCorrectlyDisplayed();
    return cy.get(sapSystemsTableRows).should('be.visible');
  });
};

export const eachInstanceHasItsHostWorkingLink = () =>
  cy.wrap(instancesData).each((instance, rowIndex) => {
    clickAllRows();
    cy.get(instanceHostLinks).eq(rowIndex).should('be.visible').click();
    validateUrl(`/hosts/${instance.hostID}`);
    basePage.goBack();
    validateUrl();
    pageTitleIsCorrectlyDisplayed();
    return cy.get(sapSystemsTableRows).should('be.visible');
  });

export const javaSystemIsDiscoveredCorrectly = () => {
  const javaSystemRowSelector = `tbody tr:contains('${availableJavaSystem.sid}')`;
  cy.get(javaSystemRowSelector).should('be.visible');
  const javaSystemTypeSelector = `${javaSystemRowSelector} td:eq(5)`;
  cy.get(javaSystemTypeSelector).should('have.text', availableJavaSystem.type);
  return tableDisplaysExpectedAmountOfSystems(4);
};

export const tableDisplaysExpectedAmountOfSystems = (systemsAmount) =>
  cy.get(sapSystemsTableRows).should('have.length', systemsAmount);

export const instanceHasItsStatusCorrectlyUpdated = (status, rowIndex) => {
  const healthClass = healthMap[status];
  const sapSystemsFirstRow = `${sapSystemsTableRows}:eq(0)`;
  const sapSystemInstanceStatusBadge = `${sapSystemsFirstRow} td:eq(1) svg`;
  cy.get(sapSystemInstanceStatusBadge).should('have.class', healthClass);

  const appLayerInstanceHealthBadge = `${sapSystemsFirstRow} + tr td div[class*="row border"]:eq(${
    rowIndex + 1
  }) div[class*="cell"]:eq(0) svg`;
  return cy.get(appLayerInstanceHealthBadge).should('have.class', healthClass);
};

export const sapSystemHealthChangesToRedAsExpected = () =>
  // 5th row, 4 app instances + 1st db instance
  instanceHasItsStatusCorrectlyUpdated('RED', 5);

export const sapDiagnosticsAgentDiscoveryVisualizationIsSkipped = () =>
  cy.get('table[class*="table-fixed"]').should('not.contain', 'DAA');

export const systemNwdIsVisible = () =>
  cy.get(`td:contains('${sapSystemNwd.sid}')`).should('be.visible');

export const systemNwdIsNotDisplayed = () =>
  cy.get(`td:contains('${sapSystemNwd.sid}')`).should('not.exist');

export const cleanUpButtonIsNotDisplayed = () =>
  cy.get(cleanUpButton).should('not.exist');

export const cleanUpButtonIsDisplayed = () =>
  cy.get(cleanUpButton).should('be.visible');

export const cleanUpButonIsDisabled = () =>
  cy.get(cleanUpButton).should('be.disabled');

export const cleanUpButonIsEnabled = () =>
  cy.get(cleanUpButton).should('be.enabled');

export const nwdSystemDataIsMarkedAsStale = () =>
  basePage.elementIsMarkedStale(nwdSystemCell);

export const nwdSystemDataIsMarkedInSync = () =>
  basePage.elementIsMarkedInSync(nwdSystemCell);

export const nwdSystemInstanceRowIsMarkedAsStale = () =>
  basePage.elementIsMarkedStale(
    getNwdApplicationInstanceRow(sapSystemNwd.applicationInstance.row)
  );

export const nwdSystemInstanceRowIsMarkedInSync = () =>
  basePage.elementIsMarkedInSync(
    getNwdApplicationInstanceRow(sapSystemNwd.applicationInstance.row)
  );

export const hddDatabaseInstanceRowIsMarkedAsStale = () =>
  basePage.elementIsMarkedStale(
    getNwdDatabaseInstanceRow(sapSystemNwd.attachedDatabase.instance.row)
  );

export const hddDatabaseInstanceRowIsMarkedInSync = () =>
  basePage.elementIsMarkedInSync(
    getNwdDatabaseInstanceRow(sapSystemNwd.attachedDatabase.instance.row)
  );

export const existentTagCannotBeModified = () =>
  cy.get(existentEnv3Tag).should('have.class', 'opacity-50');

export const addTagButtonIsDisabled = () =>
  cy.get(addTagButton).should('have.class', 'opacity-50');

export const existentTagCanBeModified = () =>
  cy.get(existentEnv3Tag).should('not.have.class', 'opacity-50');

export const addTagButtonIsEnabled = () =>
  cy.get(addTagButton).should('not.have.class', 'opacity-50');

// API
export const deregisterInstance = () =>
  apiDeregisterInstance(
    sapSystemNwd.id,
    sapSystemNwd.hostId,
    sapSystemNwd.instanceNumber
  );

export const apiRemoveAllSapSystemsTags = () =>
  apiGetSapSystems()
    .then((response) => {
      const sapSystemTags = getSapSystemTags(response.body);
      return cy
        .wrap(Object.entries(sapSystemTags))
        .each(([clusterId, tags]) =>
          cy.wrap(tags).each((tag) => apiRemoveTagBySapSystemId(clusterId, tag))
        );
    })
    .then(() => basePage.refresh());

const apiRemoveTagBySapSystemId = (systemId, tagId) =>
  basePage.apiLogin().then(({ accessToken }) =>
    cy.request({
      url: `/api/v1/sap_systems/${systemId}/tags/${tagId}`,
      method: 'DELETE',
      auth: { bearer: accessToken },
    })
  );

const apiGetSapSystems = () =>
  basePage.apiLogin().then(({ accessToken }) => {
    const url = '/api/v1/sap_systems';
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

const getSapSystemTags = (jsonData) => {
  const clusterTags = {};
  jsonData.forEach((cluster) => {
    if (cluster.tags && cluster.tags.length > 0) {
      clusterTags[cluster.id] = cluster.tags.map((tag) => tag.value);
    }
  });

  return clusterTags;
};

export const startJavaSystem = () => cy.fleet.act('sap-system-java-start');

export const apiDeregisterJavaSystems = () =>
  basePage.stopAgentsAndDeregisterHosts(javaSystemFleetHostIds);

export const moveClusteredApplicationInstance = () =>
  cy.fleet.act('sap-instance-move', {
    sid: nwdFleet.sid,
    instance: nwdFleet.messageServer.instance,
    from: nwdFleet.messageServer.host,
    to: nwdFleet.enqueueReplicator.host,
  });

export const installApplicationInstanceOnAnotherHost = () =>
  cy.fleet.act('sap-instance-copy', {
    sid: nwdFleet.sid,
    instance: nwdFleet.additionalApplicationServer.instance,
    from: nwdFleet.additionalApplicationServer.host,
    to: nwdFleet.primaryApplicationServer.host,
  });

export const uninstallApplicationInstanceFromAnotherHost = () =>
  cy.fleet.act('sap-instance-remove', {
    host: nwdFleet.primaryApplicationServer.host,
    sid: nwdFleet.sid,
    instance: nwdFleet.additionalApplicationServer.instance,
  });

const apiDeregisterInstance = (sapSystemdId, hostId, instanceNumber) => {
  const headers = {
    'Content-Type': 'application/json;charset=UTF-8',
  };

  return basePage.apiLogin().then(({ accessToken }) => {
    const url = `${
      Cypress.config().baseUrl
    }/api/v1/sap_systems/${sapSystemdId}/hosts/${hostId}/instances/${instanceNumber}`;
    return cy.request({
      method: 'DELETE',
      url: url,
      headers: headers,
      auth: {
        bearer: accessToken,
      },
    });
  });
};

// Every host of the SAP system stops first, as each running agent reports the
// system again. Then web deregisters the host.
export const apiDeregisterNwpHost = () => {
  basePage.stopAgentsAndWaitForCriticalHeartbeats(sapSystemNwp.hostIds);
  return basePage.stopAgentsAndDeregisterHosts([sapSystemNwp.hanaPrimary.id]);
};

export const apiDeregisterNwqHost = () => {
  basePage.stopAgentsAndWaitForCriticalHeartbeats(sapSystemNwq.hostIds);
  return basePage.stopAgentsAndDeregisterHosts([
    sapSystemNwq.messageserverInstance.id,
  ]);
};

export const apiDeregisterNwdInstances = () => {
  basePage.stopAgentsAndWaitForCriticalHeartbeats(sapSystemNwd.hostIds);
  return basePage.stopAgentsAndDeregisterHosts(
    sapSystemNwd.applicationInstances.map(({ id }) => id)
  );
};

export const startNwdSystemAgents = () =>
  basePage.startAgentsAndWaitForHosts(sapSystemNwd.hostIds);

export const markNwdInstance01Absent = () =>
  cy.fleet.act('sap-instances-absent', {
    host: nwdFleet.primaryApplicationServer.host,
  });

export const markNwdInstance01Present = () =>
  cy.fleet.act('sap-instances-present', {
    host: nwdFleet.primaryApplicationServer.host,
  });

export const markNwdMessageServerAbsent = () =>
  cy.fleet.act('sap-instances-absent', { host: nwdFleet.messageServer.host });

export const markNwdMessageServerPresent = () =>
  cy.fleet.act('sap-instances-present', { host: nwdFleet.messageServer.host });

export const markHddPrimaryAbsent = () =>
  cy.fleet.act('sap-instances-absent', { host: hddPrimaryFleet.host });

export const nwdInstanceReportsStatus = (status) =>
  cy.fleet.act('sap-instance-status', {
    ...nwdInstanceByStatus[status],
    sid: nwdFleet.sid,
    status,
  });

export const hddPrimaryReportsRedStatus = () =>
  cy.fleet.act('sap-instance-status', { ...hddPrimaryFleet, status: 'RED' });

export const startSapDiagnosticsAgent = () =>
  cy.fleet.act('sap-diagnostics-agent', diagnosticsAgentFleet);

export const apiSetTagNwdSystem = () => apiSetTag(sapSystemNwd.sid, 'env3');

const apiSetTag = (systemSid, tag) => {
  const systemId = systemIdBySid(systemSid);
  return basePage.apiSetTag('sap_systems', systemId, tag);
};

const systemIdBySid = (systemName) =>
  availableSAPSystems.find(({ sid }) => sid === systemName).id;

export const apiCreateUserWithSapSystemTagsAbility = () =>
  basePage.apiCreateUserWithAbilities([
    { name: 'all', resource: 'sap_system_tags' },
  ]);

export const startNwdSystemAgent = () =>
  cy.fleet.startAgent(sapSystemNwd.agentId);

export const stopNwdSystemAgent = () =>
  cy.fleet.stopAgent(sapSystemNwd.agentId);

export const startHddDatabaseAgent = () =>
  cy.fleet.startAgent(sapSystemNwd.attachedDatabase.agentId);

export const stopHddDatabaseAgent = () =>
  cy.fleet.stopAgent(sapSystemNwd.attachedDatabase.agentId);

export const prepareApplicationInstanceCleanUp = () =>
  markNwdMessageServerAbsent();

export const prepareDatabaseInstanceCleanUp = () => {
  markNwdMessageServerPresent();
  return markHddPrimaryAbsent();
};

export const apiCreateUserWithAppInstanceCleanUpAbility = () =>
  basePage.apiCreateUserWithAbilities([
    { name: 'cleanup', resource: 'application_instance' },
  ]);

export const apiCreateUserWithDatabaseCleanUpAbility = () =>
  basePage.apiCreateUserWithAbilities([
    { name: 'cleanup', resource: 'database_instance' },
  ]);
