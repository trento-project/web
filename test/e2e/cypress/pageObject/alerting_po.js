// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

/* This page object handles alerting functionality.
It was created to keep alerting logic separate from other concerns, even though there is no dedicated "Alerting" page in the UI.*/

export * from './base_po';
import * as basePage from './base_po';

const alertingDevEnvSettings = {
  enabled: true,
  smtpServer: 'localhost',
  smtpPort: '1025',
  smtpUsername: 'trentouser',
  smtpPassword: 'pass',
  senderEmail: 'alerts@trento-project.io',
  recipientEmail: 'admin@trento-project.io',
};

const testHost = { hostname: 'vmhdbprd01' };

// In the fleet, SAPHanaSR on the secondary node of hana_cluster_1 reports a
// failed replication, so the cluster is critical.
const testClusterNode = {
  cluster: 'hana_cluster_1',
  node: 'vmhdbdev01',
  sid: 'HDD',
};

const testSapSystemInstance = {
  host: 'vmnwdev04',
  sid: 'NWD',
  instance: 'D02',
};

const testDatabaseInstance = {
  host: 'vmhdbdev02',
  sid: 'HDD',
  instance: 'HDB10',
};

// Selectors

const testEmailButton = '[aria-label="alerting-test-email-button"]';
const testEmailSentToaster = 'p:contains("Test email sent!")';
const testEmailFailedToaster = 'p:contains("Test email delivery failed!")';

export const setDefaultAlertingSettings = () =>
  basePage.getAlertingSettings().then((resp) => {
    if (resp.status === 404 || resp.body.enforced_from_env === false) {
      const requestMethod = resp.status === 404 ? 'POST' : 'PATCH';
      apiSetDevEnvAlertingSettings(requestMethod);
    }
  });

export const apiSetDevEnvAlertingSettings = (
  method = 'POST',
  settings = alertingDevEnvSettings
) =>
  basePage.apiLogin().then(({ accessToken }) =>
    cy.request({
      url: '/api/v1/settings/alerting',
      method: method,
      auth: {
        bearer: accessToken,
      },
      body: {
        enabled: settings.enabled,
        smtp_server: settings.smtpServer,
        smtp_port: settings.smtpPort,
        smtp_username: settings.smtpUsername,
        smtp_password: settings.smtpPassword,
        sender_email: settings.senderEmail,
        recipient_email: settings.recipientEmail,
      },
    })
  );

export const apiSetDevEnvInvalidAlertingSettings = () =>
  apiSetDevEnvAlertingSettings('PATCH', { smtpPort: 1024 });

export const emailIsReceived = (type) =>
  cy
    .task('searchEmailInMailpit', { subject: `Trento Alert: ${type}` })
    .then((result) => cy.wrap(result.length).should('equal', 1));

export const emailIsNotReceived = (type) =>
  cy
    .task('searchEmailInMailpit', {
      subject: `Trento Alert: ${type}`,
      options: { retries: 0 },
    })
    .then((result) => cy.wrap(result.length).should('equal', 0));

export const heartbeatFailedEmailIsReceived = () =>
  emailIsReceived(`Host ${testHost.hostname} stopped reporting`);

export const triggerHeartbeatFailedAlertingEmail = () =>
  cy.fleet.stopAgent(testHost.hostname);

export const triggerHostAlertingEmail = () =>
  cy.fleet.act('hosts-saptune-netweaver', {
    host: testHost.hostname,
    tuning_state: 'not compliant',
  });

// The replication of the cluster recovers, so the cluster health passes. Then
// it fails again, and the cluster health goes critical.
export const triggerClusterAlertingEmail = () => {
  cy.fleet.act('alerting-hana-sr-health', {
    ...testClusterNode,
    sr_health_state: 4,
    sync_state: 'SOK',
  });
  return cy.fleet.act('alerting-hana-sr-health', {
    ...testClusterNode,
    sr_health_state: 1,
    sync_state: 'SOK',
  });
};

export const triggerSapSystemAlertingEmail = () =>
  cy.fleet.act('sap-instance-status', {
    ...testSapSystemInstance,
    status: 'RED',
  });

export const triggerDatabaseAlertingEmail = () =>
  cy.fleet.act('sap-instance-status', {
    ...testDatabaseInstance,
    status: 'RED',
  });

export const triggerTestEmail = () =>
  cy.get(testEmailButton).should('be.enabled').click();

export const testEmailSentToasterIsDisplayed = () =>
  cy.get(testEmailSentToaster).should('be.visible');

export const testEmailFailedToasterIsDisplayed = () =>
  cy.get(testEmailFailedToaster).should('be.visible');

export const deleteAllEmailsFromMailpit = () => {
  if (Cypress.expose('ALERTING_TESTS')) cy.task('deleteAllEmailsFromMailpit');
};
