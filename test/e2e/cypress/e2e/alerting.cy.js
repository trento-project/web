// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import * as alertingPage from '../pageObject/alerting_po';

context('Email Alerting feature', () => {
  before(function () {
    if (!Cypress.expose('ALERTING_TESTS')) {
      // alerting tests are only run when the alerting env is available
      this.skip();
    }
    alertingPage.clearSMLMSettings();
    cy.fleet.reset();
    alertingPage.deleteAllEmailsFromMailpit();
    alertingPage.setDefaultAlertingSettings();
  });

  describe('Receive alerting emails when specific actions trigger them', () => {
    it('Receive email when host health goes critical', () => {
      alertingPage.triggerHostAlertingEmail();
      alertingPage.emailIsReceived(alertingPage.hostSubject);
    });

    it('Receive email when cluster health goes critical', () => {
      alertingPage.triggerClusterAlertingEmail();
      alertingPage.emailIsReceived(alertingPage.clusterSubject);
    });

    it('Receive email when SAP System health goes critical', () => {
      alertingPage.triggerSapSystemAlertingEmail();
      alertingPage.emailIsReceived(alertingPage.sapSystemSubject);
    });

    it('Receive email when Database health goes critical', () => {
      alertingPage.triggerDatabaseAlertingEmail();
      alertingPage.emailIsReceived(alertingPage.databaseSubject);
    });

    it('Receive email when the host heartbeat fails', () => {
      alertingPage.triggerHeartbeatFailedAlertingEmail();
      alertingPage.heartbeatFailedEmailIsReceived();
    });
  });

  describe('Test email', () => {
    beforeEach(() => {
      alertingPage.deleteAllEmailsFromMailpit();
      alertingPage.setDefaultAlertingSettings();
    });

    it('should not receive an email when alerting settings configuration is wrong and test email is requested', function () {
      // skipping the test if alerting settings cannot be changed using the API as they are enforced by env variables
      if (!Cypress.expose('ALERTING_DB_TESTS')) {
        // alerting settings are enforced by env variables in this environment
        this.skip();
      }

      alertingPage.apiSetDevEnvInvalidAlertingSettings();
      alertingPage.visit('/settings');
      alertingPage.triggerTestEmail();
      alertingPage.testEmailFailedToasterIsDisplayed();
      alertingPage.emailIsNotReceived(alertingPage.testEmailSubject);
    });

    it('should receive an email when alerting settings are properly configured and test email is requested', () => {
      alertingPage.visit('/settings');
      alertingPage.triggerTestEmail();
      alertingPage.testEmailSentToasterIsDisplayed();
      alertingPage.emailIsReceived(alertingPage.testEmailSubject);
    });
  });

  after(() => alertingPage.deleteAllEmailsFromMailpit());
});
