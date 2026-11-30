// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { escapeRegExp } from 'lodash';
import { TOTP } from 'totp-generator';
import { createUserRequestFactory } from '@lib/test-utils/factories';

export const plainUser = {
  username: 'trentoidp',
  password: 'password',
  fullname: 'Trento IDP user Of Monk',
  email: 'trentoidp@trento.suse.com',
};

export const adminUser = {
  username: 'admin',
  password: 'admin',
  fullname: 'Trento Admin',
  email: 'admin@trento.suse.com',
  permissions: 'all:all',
};

const password = 'password';

const user = createUserRequestFactory.build({
  password,
  password_confirmation: password,
});

// Selectors
const pageTitle = 'h1';
const userDropdownMenuButton = 'header button[id*="menu"]';
const userDropdownProfileButton = 'a:contains("Profile")';
const accessForbiddenMessage =
  'div:contains("Access to this page is forbidden")';
export const navigation = {
  navigationItems: 'nav a',
  activityLog: 'a:contains("Activity Log")',
  hosts: 'a:contains("Hosts")',
};
const signOutButton = 'button:contains("Sign out")';
const removeEnv1TagButton = 'span span:contains("env1") span';
export const addTagButtons = 'span span:contains("Add Tag")';
const usernameMenu = `span[class="flex items-center"]:contains("${plainUser.username}")`;

// UI Interactions
export const visit = (url = '/', params = '', options = {}) =>
  cy.visit([url, params].filter(Boolean).join('?'), options);

export const goBack = () => cy.go('back');

export const clickUsernameMenu = () => cy.get(usernameMenu).click();

export const validateUrl = (url = '/') =>
  cy.url().should('eq', `${Cypress.config().baseUrl}${url}`);

export const refresh = () => cy.reload();

export const addTagByColumnValue = (columnValue, tagValue) =>
  cy
    .get(`td:contains(${columnValue})`)
    .parents('tr')
    .within(() => cy.get(addTagButtons).type(`${tagValue}{enter}`));

export const clickActivityLogNavigationItem = () =>
  cy.get(navigation.activityLog).click();

export const clickActivityLogNavigationItem5Times = () => {
  for (let i = 0; i < 5; i++) {
    clickActivityLogNavigationItem();
  }
};

export const clickSignOutButton = () => {
  clickUserDropdownMenuButton();
  return cy.get(signOutButton).click();
};

export const clickUserDropdownMenuButton = () =>
  cy.get(userDropdownMenuButton).click();

export const clickUserDropdownProfileButton = () =>
  cy.get(userDropdownProfileButton).click();

const _getTotpWaitTime = (forceNext) => {
  const currentTime = Date.now();
  const totpDuration = 30000;
  const minimumRemainingTimeToReuse = 10000;
  const expirationTime = Math.ceil(currentTime / totpDuration) * totpDuration;
  const remainingTime = Math.floor(expirationTime - currentTime);

  const totpWaitingTime =
    forceNext === false && remainingTime > minimumRemainingTimeToReuse
      ? 0
      : remainingTime;

  return totpWaitingTime;
};

export const typeNextGeneratedTotpCode = (
  totpSecret,
  inputField,
  forceNext = false
) => {
  const timeToWait = _getTotpWaitTime(forceNext);

  return cy.wait(timeToWait).then(() =>
    cy.wrap(TOTP.generate(totpSecret)).then(({ otp }) =>
      cy
        .get(inputField)
        .clear()
        .type(otp)
        .then(() => otp)
    )
  );
};

export const selectOptions = '[role="listbox"] [role="option"]';

export const selectFromDropdown = (selector, choice) => {
  cy.get(selector).click();
  return cy
    .contains(selectOptions, new RegExp(`^${escapeRegExp(choice)}$`))
    .click();
};

export const selectFilter = (filterTitle, option) => {
  const filterButton = `[data-testid="filter-${filterTitle}"]`;

  selectFromDropdown(filterButton, option);
  // Filters keep the options list open after a selection
  return cy.get(filterButton).click();
};

export const getSelectControlValue = (ariaLabel) =>
  `div:has(> ${ariaLabel}) [class$="-singleValue"]`;

// Every paginated list renders the same items per page selection
const itemsPerPageButton = getSelectControlValue('[aria-label="per-page"]');

export const selectItemsPerPage = (amount) =>
  selectFromDropdown(itemsPerPageButton, `${amount}`);

export const selectedItemsPerPageIs = (amount) =>
  cy.get(itemsPerPageButton).should('have.text', `${amount}`);

export const clickOutside = () => cy.get('body').click();

export const goNavigationMenuItem = (item) =>
  cy.get(`a:contains("${item}")`).click();

// UI Validations

export const shouldRedirectToIdpUrl = () =>
  cy.url().should('contain', '/realms/trento');

export const plainUsernameIsDisplayed = () =>
  cy.get(usernameMenu).should('be.visible');

export const userDropdownMenuButtonHasTheExpectedText = (username) =>
  cy.get(userDropdownMenuButton).should('have.text', username);

export const pageTitleIsCorrectlyDisplayed = (title) =>
  cy.get(pageTitle).should('contain', title);

export const healthIconIsCorrectlyDisplayed = (icon, health) =>
  cy.get(icon).should('have.attr', 'data-health-state', health);

export const accessForbiddenMessageIsDisplayed = () =>
  cy.get(accessForbiddenMessage).should('be.visible');

export const validateItemNotPresentInNavigationMenu = (itemName) =>
  cy
    .get(navigation.navigationItems)
    .each(($element) => cy.wrap($element).should('not.include.text', itemName));

export const validateItemPresentInNavigationMenu = (navigationMenuItem) =>
  cy.get(`a:contains("${navigationMenuItem}")`).should('be.visible');

export const addTagButtonsAreDisabled = () =>
  cy.get(addTagButtons).should('have.class', 'opacity-50');

export const addTagButtonsAreNotDisabled = () =>
  cy.get(addTagButtons).should('not.have.class', 'opacity-50');

export const removeTagButtonIsDisabled = () =>
  cy.get(removeEnv1TagButton).should('have.class', 'opacity-50');

export const removeTagButtonIsEnabled = () =>
  cy.get(removeEnv1TagButton).should('not.have.class', 'opacity-50');

export const elementIsMarkedStale = (element, timeout = 20000) =>
  cy.get(element, { timeout }).should('have.class', 'bg-gray-100');

export const elementIsMarkedInSync = (element, timeout = 20000) =>
  cy.get(element, { timeout }).should('not.have.class', 'bg-gray-100');

export const healthIconIsMarkedStale = (icon, timeout = 20000) =>
  cy.get(icon, { timeout }).should('have.attr', 'data-stale');

export const healthIconIsMarkedInSync = (icon, timeout = 20000) =>
  cy.get(icon, { timeout }).should('not.have.attr', 'data-stale');

// API Interactions & Validations

export const validateResponseStatusCode = (endpointAlias, expectedStatusCode) =>
  cy
    .wait(`@${endpointAlias}`)
    .its('response.statusCode')
    .should('eq', expectedStatusCode);

export const getLoginCredentials = (username, password) => {
  if (username !== undefined && password !== undefined) {
    return cy.wrap({ username, password });
  }

  return cy
    .env(['login_user', 'login_password'])
    .then(({ login_user, login_password }) => ({
      username: login_user,
      password: login_password,
    }));
};

const requestLogin = (credentials) =>
  cy
    .request({
      method: 'POST',
      url: '/api/session',
      body: credentials,
    })
    .then((response) => {
      const { access_token: accessToken, refresh_token: refreshToken } =
        response.body;
      return { accessToken, refreshToken };
    });

export const apiLogin = (username, password) =>
  getLoginCredentials(username, password).then(requestLogin);

export const apiLoginAndCreateSession = (username, password) =>
  getLoginCredentials(username, password).then((credentials) =>
    cy.session([credentials.username, credentials.password], () => {
      requestLogin(credentials).then(({ accessToken, refreshToken }) => {
        window.localStorage.setItem('access_token', accessToken);
        window.localStorage.setItem('refresh_token', refreshToken);
      });
    })
  );

export const logout = () => {
  cy.window().then((win) => {
    win.localStorage.removeItem('access_token');
    win.localStorage.removeItem('refresh_token');
  });
  return Cypress.session.clearAllSavedSessions();
};

export const apiDeleteUser = (id, accessToken) =>
  cy.request({
    url: `/api/v1/users/${id}`,
    method: 'DELETE',
    auth: { bearer: accessToken },
  });

export const apiDeleteAllUsers = () =>
  apiLogin().then(({ accessToken }) =>
    cy
      .request({
        url: '/api/v1/users',
        method: 'GET',
        auth: { bearer: accessToken },
      })
      .then(({ body: users }) =>
        cy.wrap(users).each(({ id }) => {
          if (id !== 1) return apiDeleteUser(id, accessToken);
        })
      )
  );

const hasRefreshToken = () =>
  cy.window().then((win) => Boolean(win.localStorage.getItem('refresh_token')));

export const waitForRequest = (
  requestAlias,
  { timeout = 5000, retryUnauthorized = true } = {}
) =>
  cy.wait(`@${requestAlias}`, { timeout: timeout }).then((request) => {
    // Handle interrupted requests such as "CDP Fetch request canceled by the browser" events.
    if (typeof request.response == 'undefined') {
      return request;
    }

    if (!retryUnauthorized || request.response.statusCode !== 401) {
      return request;
    }

    return hasRefreshToken().then((hasToken) => {
      if (!hasToken) return request;
      return cy.wait(`@${requestAlias}`, { timeout: timeout });
    });
  });

export const preloadTestData = ({ isDataLoadedFunc = isTestDataLoaded } = {}) =>
  /**
   * Preload required test data.
   * It must run photofinish scenario twice as the order of sent payloads is relevant
   * and the tests require a fully loaded scenario which only happens when the
   * scenario is sent in the second time.
   */
  isDataLoadedFunc().then((isLoaded) => {
    if (!isLoaded) loadScenario('healthy-27-node-SAP-cluster');
    return loadScenario('healthy-27-node-SAP-cluster');
  });

export const loadScenario = (scenario) => {
  const [projectRoot, photofinishBinary] = [
    Cypress.expose('project_root'),
    Cypress.expose('photofinish_binary'),
  ];
  const isTrentoProdInstance = Cypress.expose('web_mode') === 'prod';
  const photofinishExecTimeout = isTrentoProdInstance ? 180000 : 60000;

  const baseUrl = Cypress.config().baseUrl;

  if (!photofinishBinary) {
    cy.log('Photofinish binary not present');
    return;
  }

  let photofinishCommand = `cd ${projectRoot} && ${photofinishBinary} run --url "${baseUrl}/api/v1/collect" ${scenario}`;

  const runPhotofinish = (apiKey) => {
    photofinishCommand = apiKey
      ? `${photofinishCommand} "${apiKey}"`
      : photofinishCommand;
    cy.log(`Shooting scenario "${scenario}" to: ${baseUrl}`);
    return cy.task(
      'exec',
      { command: photofinishCommand, timeout: photofinishExecTimeout },
      { timeout: photofinishExecTimeout + 5000 }
    );
  };

  if (Cypress.expose('web_mode') === 'dev') return runPhotofinish();
  else return getApiKey().then((apiKey) => runPhotofinish(apiKey));
};

export const getApiKey = () =>
  apiLogin().then(({ accessToken }) =>
    cy
      .request({
        url: '/api/v1/settings/api_key',
        method: 'GET',
        auth: {
          bearer: accessToken,
        },
      })
      .then((response) => response.body.generated_api_key)
  );

const apiGetHosts = (accessToken) =>
  cy
    .request({
      url: '/api/v1/hosts',
      auth: { bearer: accessToken },
      log: false,
    })
    .then(({ body }) => body);

const isTestDataLoaded = () =>
  apiLogin()
    .then(({ accessToken }) => apiGetHosts(accessToken))
    .then((hosts) => hosts.length !== 0);

export const startAgentsHeartbeat = (agents) => {
  if (Cypress.expose('web_mode') === 'dev') {
    return cy.task('startAgentHeartbeat', { agents });
  }

  return getApiKey().then((apiKey) =>
    cy.task('startAgentHeartbeat', { agents, apiKey })
  );
};

export const apiCreateUserWithAbilities = (abilities) =>
  apiLogin().then(({ accessToken }) =>
    cy
      .request({
        url: '/api/v1/abilities',
        method: 'GET',
        auth: { bearer: accessToken },
        body: {},
      })
      .then(({ body }) => {
        const abilitiesWithID = abilities.map((ability) => ({
          ...body.find(
            ({ name, resource }) =>
              ability.name === name && ability.resource === resource
          ),
        }));

        return cy.request({
          url: '/api/v1/users',
          method: 'POST',
          auth: { bearer: accessToken },
          body: { ...user, abilities: abilitiesWithID },
        });
      })
  );

export const apiAcceptAnalyticsEula = (
  username = user.username,
  pass = password
) =>
  apiLogin(username, pass).then(({ accessToken }) =>
    cy.request({
      url: '/api/v1/profile',
      method: 'PATCH',
      auth: { bearer: accessToken },
      body: { analytics_eula_accepted: true },
    })
  );

export const apiDeregisterHost = (hostId) =>
  isHostRegistered(hostId).then((isRegistered) => {
    if (isRegistered) {
      return apiLogin().then(({ accessToken }) => {
        const url = `/api/v1/hosts/${hostId}`;
        return cy.request({
          method: 'DELETE',
          url: url,
          auth: {
            bearer: accessToken,
          },
        });
      });
    } else return;
  });

export const stopAgentsHeartbeat = (agents = []) =>
  cy.task('stopAgentsHeartbeat', { agents });

const hostnamesWithPassingHeartbeat = (hosts) =>
  hosts
    .filter(({ heartbeat }) => heartbeat === 'passing')
    .map(({ hostname }) => hostname);

export const waitForHeartbeatsExpired = (timeout = 30000, interval = 1000) =>
  apiLogin().then(({ accessToken }) => {
    const deadline = Date.now() + timeout;

    const pollUntilNoHeartbeats = () =>
      apiGetHosts(accessToken).then((hosts) => {
        const hostnames = hostnamesWithPassingHeartbeat(hosts);
        if (hostnames.length === 0) return;
        if (Date.now() > deadline) {
          throw new Error(
            `Hosts heartbeats not expired after ${timeout}ms: ${hostnames.join(', ')}`
          );
        }
        // eslint-disable-next-line cypress/no-unnecessary-waiting
        return cy.wait(interval, { log: false }).then(pollUntilNoHeartbeats);
      });

    return pollUntilNoHeartbeats();
  });

// Polls a GET endpoint of web until `isDone(body)` holds, for at most `timeout` ms.
const pollApiUntil = (url, isDone, failure, timeout, interval = 1000) =>
  apiLogin().then(({ accessToken }) => {
    const deadline = Date.now() + timeout;

    const poll = () =>
      cy
        .request({ url, auth: { bearer: accessToken }, log: false })
        .then(({ body }) => {
          if (isDone(body)) return;
          if (Date.now() > deadline) {
            throw new Error(`${failure} after ${timeout}ms`);
          }
          // eslint-disable-next-line cypress/no-unnecessary-waiting
          return cy.wait(interval, { log: false }).then(poll);
        });

    return poll();
  });

// cy.fleet.stopAgent and cy.fleet.startAgent do not wait for web. This waits until web
// lists the host with the heartbeat ('passing' or 'critical').
export const waitForHostHeartbeat = (hostId, heartbeat, timeout = 30000) =>
  pollApiUntil(
    '/api/v1/hosts',
    (hosts) =>
      hosts.some((host) => host.id === hostId && host.heartbeat === heartbeat),
    `Host ${hostId} not listed with a ${heartbeat} heartbeat`,
    timeout
  );

// A cluster, and a host in it, come back with the next cluster discovery of a
// host that registers again, after its heartbeat passes.
export const waitForClusterListed = (clusterId, timeout = 30000) =>
  pollApiUntil(
    '/api/v2/clusters',
    (clusters) => clusters.some(({ id }) => id === clusterId),
    `Cluster ${clusterId} not listed`,
    timeout
  );

export const waitForHostInCluster = (hostId, clusterId, timeout = 30000) =>
  pollApiUntil(
    '/api/v1/hosts',
    (hosts) =>
      hosts.some((host) => host.id === hostId && host.cluster_id === clusterId),
    `Host ${hostId} not listed in cluster ${clusterId}`,
    timeout
  );

export const stopAgentsAndWaitForCriticalHeartbeats = (hostIds) =>
  cy
    .wrap(hostIds)
    .each((hostId) => cy.fleet.stopAgent(hostId))
    .each((hostId) => waitForHostHeartbeat(hostId, 'critical'));

// Web deregisters a host only when its heartbeat is critical, so the agent stops first.
// cy.fleet.startAgent, or the next cy.fleet.reset, registers the host again.
export const stopAgentsAndDeregisterHosts = (hostIds) =>
  stopAgentsAndWaitForCriticalHeartbeats(hostIds).each((hostId) =>
    apiDeregisterHost(hostId)
  );

export const startAgentsAndWaitForHosts = (hostIds) =>
  cy
    .wrap(hostIds)
    .each((hostId) => cy.fleet.startAgent(hostId))
    .each((hostId) => waitForHostHeartbeat(hostId, 'passing'));

export const isHostRegistered = (hostId) =>
  apiLogin()
    .then(({ accessToken }) => apiGetHosts(accessToken))
    .then((hosts) => hosts.some((host) => host.id === hostId));

export const loginWithoutAbilities = () =>
  apiLoginAndCreateSession(user.username, password);

export const loginWithAbilities = () =>
  apiLoginAndCreateSession(user.username, password);

export const apiCreateUserWithoutAbilities = () =>
  apiCreateUserWithAbilities([]);

export const getResourceTags = (resourceResponse) => {
  const resourceTags = {};
  resourceResponse.forEach((resourceItem) => {
    if (resourceItem.tags && resourceItem.tags.length > 0) {
      resourceTags[resourceItem.id] = resourceItem.tags.map((tag) => tag.value);
    }
  });
  return resourceTags;
};

export const apiSetTag = (resource, resourceId, tag) =>
  apiLogin().then(({ accessToken }) =>
    cy.request({
      url: `/api/v1/${resource}/${resourceId}/tags`,
      method: 'POST',
      auth: { bearer: accessToken },
      body: { value: tag },
    })
  );

export const apiSelectChecks = (clusterId, checks) => {
  const checksBody = JSON.stringify({
    checks: checks,
  });

  const headers = {
    'Content-Type': 'application/json;charset=UTF-8',
  };

  return apiLogin().then(({ accessToken }) => {
    const url = `/api/v1/clusters/${clusterId}/checks`;
    return cy.request({
      method: 'POST',
      url: url,
      body: checksBody,
      headers: headers,
      auth: {
        bearer: accessToken,
      },
    });
  });
};

export const saveSMLMSettings = ({ url, username, password, ca_cert }) =>
  clearSMLMSettings().then(() =>
    apiLogin().then(({ accessToken }) =>
      cy.request({
        url: '/api/v1/settings/smlm',
        method: 'POST',
        auth: {
          bearer: accessToken,
        },
        body: {
          url,
          username,
          password,
          ...(ca_cert && { ca_cert }),
        },
      })
    )
  );

export const clearSMLMSettings = () =>
  apiLogin().then(({ accessToken }) =>
    cy.request({
      url: '/api/v1/settings/smlm',
      method: 'DELETE',
      auth: {
        bearer: accessToken,
      },
    })
  );

export const getAlertingSettings = () =>
  apiLogin().then(({ accessToken }) =>
    cy.request({
      url: '/api/v1/settings/alerting',
      method: 'GET',
      auth: {
        bearer: accessToken,
      },
      failOnStatusCode: false,
    })
  );

export const interceptInitialDataFetch = () => {
  cy.intercept('/api/v1/hosts').as('hostsInitialFetch');
  cy.intercept('/api/v1/sap_systems').as('sapSystemsInitialFetch');
  cy.intercept('/api/v1/databases').as('databasesInitialFetch');
  return cy.intercept('/api/v2/clusters').as('clustersInitialFetch');
};

export const waitForInitialDataFetch = () => {
  waitForRequest('hostsInitialFetch');
  waitForRequest('sapSystemsInitialFetch');
  waitForRequest('databasesInitialFetch');
  return waitForRequest('clustersInitialFetch');
};

export const interceptRefreshTokenRequest = () =>
  cy.intercept('/api/session/refresh').as('refreshEndpoint');

export const waitForRefreshRequest = () => waitForRequest('refreshEndpoint');

export const checkRefreshRequestCount = (count) =>
  cy.get('@refreshEndpoint.all').should('have.length', count);

// Other support helpers
export const clearAccessTokenFromStorage = () =>
  cy.clearLocalStorage('access_token');
