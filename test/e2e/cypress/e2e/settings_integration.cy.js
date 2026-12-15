// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import * as settingsPage from '../pageObject/settings_po';
import * as hostDetailsPage from '../pageObject/host_details_po';

describe('Alerting settings from DB', () => {
  before(function () {
    if (!Cypress.expose('ALERTING_DB_TESTS')) {
      // alerting settings cannot be changed through the API in this environment
      this.skip();
    }
  });

  beforeEach(() => {
    settingsPage.resetAlertingSettingsDB();
    settingsPage.visit();
    settingsPage.waitForRequest('alertingSettingsEndpoint');
  });

  describe('when not previously set', () => {
    it('should be displayed with their placeholder values', () => {
      settingsPage.alertingConfigDisplaysPlaceholderValues();
    });

    it('should show empty fields when edit modal is opened', () => {
      settingsPage.clickAlertingEditButton();
      settingsPage.alertingEditFormDisplaysEmptyFields();
    });

    it('should be created successfully', () => {
      settingsPage.clickAlertingEditButton();
      settingsPage.enterAlertingInitialSettings();
      settingsPage.alertingConfigDisplaysInitialValues();
    });
  });

  describe('when previously set', () => {
    beforeEach(() => {
      settingsPage.saveInitialAlertingSettings();
      settingsPage.refresh();
      settingsPage.waitForRequest('alertingSettingsEndpoint');
    });

    it('should display their current values', () => {
      settingsPage.alertingConfigDisplaysInitialValues();
    });

    it('should show current values when edit modal is opened', () => {
      settingsPage.clickAlertingEditButton();
      settingsPage.alertingEditFormDisplaysInitialSettings();
    });

    it('should be updated successfully without password', () => {
      settingsPage.clickAlertingEditButton();
      settingsPage.enterAlertingUpdateSettingsWithoutPassword();
      settingsPage.alertingConfigDisplaysUpdateValues();
    });

    it('should update successfully with password', () => {
      settingsPage.clickAlertingEditButton();
      settingsPage.enterAlertingUpdateSettingsWithPassword();
      settingsPage.alertingConfigDisplaysUpdateValues();
    });
  });

  describe('validation', () => {
    settingsPage.alertingErrorScenarios.forEach(
      ({
        name,
        valueConf: { values, removePasswordProtection },
        errorConf,
      }) => {
        it(`should fail when ${name}`, () => {
          settingsPage.clickAlertingEditButton();
          settingsPage.enterAlertingSettings(values, removePasswordProtection);
          settingsPage.showExpectedErrors(errorConf);
        });
      }
    );
  });

  describe('access control', () => {
    beforeEach(() => {
      settingsPage.apiDeleteAllUsers();
      settingsPage.logout();
    });

    it('should enable edit button if the user has the correct abilities', () => {
      settingsPage.apiCreateUserWithSettingsAbilities();
      settingsPage.apiAcceptAnalyticsEula();
      settingsPage.loginWithAbilities();
      settingsPage.visit();
      settingsPage.alertingEditButtonIsEnabled();
    });

    it('should disable edit button if the user has no abilities', () => {
      settingsPage.apiCreateUserWithoutAbilities();
      settingsPage.apiAcceptAnalyticsEula();
      settingsPage.loginWithAbilities();
      settingsPage.visit();
      settingsPage.alertingEditButtonIsDisabled();
    });
  });
});

describe('Check executions settings enforced from env', () => {
  const checksFrequencyFromEnv = Cypress.expose('CHECKS_FREQUENCY_FROM_ENV');

  before(function () {
    if (!checksFrequencyFromEnv) {
      // the checks frequency is not set by the environment
      this.skip();
    }
  });

  beforeEach(() => {
    settingsPage.visit();
    settingsPage.waitForRequest('checksFrequencySettingsEndpoint');
  });

  it('should be displayed correctly', () => {
    settingsPage.checksFrequencyDisplaysEnvValue(checksFrequencyFromEnv);
  });

  it('should have an edit button that is disabled', () => {
    settingsPage.checksFrequencyEditButtonIsDisabled();
  });
});

describe('Check executions of a host with the system setting from env', () => {
  const checksFrequencyFromEnv = Cypress.expose('CHECKS_FREQUENCY_FROM_ENV');
  const systemSettingLabels = { disabled: 'Disabled', '6h': 'Every 6 hours' };

  before(function () {
    if (!checksFrequencyFromEnv) {
      // the checks frequency is not set by the environment
      this.skip();
    }
    hostDetailsPage.preloadTestData();
  });

  beforeEach(() => {
    hostDetailsPage.apiDeleteChecksSchedule();
    hostDetailsPage.visitHostSettings();
  });

  after(() => {
    if (checksFrequencyFromEnv) hostDetailsPage.apiDeleteChecksSchedule();
  });

  it('should follow the system setting from env', () => {
    hostDetailsPage.checksFrequencyIsTheExpected(
      systemSettingLabels[checksFrequencyFromEnv],
      '(Uses system setting)'
    );
  });

  it('should set an own frequency', () => {
    hostDetailsPage.clickChecksFrequencyEditButton();
    if (checksFrequencyFromEnv === 'disabled') {
      hostDetailsPage.toggleChecksFrequencyEnabled();
    }
    hostDetailsPage.selectChecksFrequency(12, 'Hours');
    hostDetailsPage.clickChecksFrequencySaveButton();
    hostDetailsPage.checksFrequencySettingsModalIsNotDisplayed();
    hostDetailsPage.checksFrequencyIsTheExpected(
      'Every 12 hours',
      `(Overrides system setting: ${systemSettingLabels[checksFrequencyFromEnv]})`
    );
  });
});
