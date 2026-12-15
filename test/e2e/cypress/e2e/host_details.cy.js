// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import * as hostDetailsPage from '../pageObject/host_details_po';

import { selectedHost } from '../fixtures/host-details/selected_host';

context('Host Details', () => {
  before(() => {
    hostDetailsPage.preloadTestData();
    hostDetailsPage.startAgentHeartbeat();
  });

  after(() => {
    hostDetailsPage.stopAgentsHeartbeat();
  });

  describe('Navigation to the selected host', () => {
    it('should navigate to the selected host', () => {
      hostDetailsPage.visit();
      hostDetailsPage.clickSelectedHost();
      hostDetailsPage.validateSelectedHostUrl();
    });
  });

  describe('Detailed view for a specific host should be available', () => {
    beforeEach(() => {
      hostDetailsPage.visitSelectedHost();
    });

    it('should highlight the hosts sidebar entry', () => {
      hostDetailsPage.hostNavigationItemIsHighlighted();
    });

    it('should show the correct host health', () => {
      hostDetailsPage.pageTitleHealthIsCorrectlyDisplayed();
    });

    it('should have expected health details tooltip in header', () => {
      hostDetailsPage.mouseOverHostHealth();
      hostDetailsPage.healthTooltipIsDisplayed();
    });

    it('should show the correct cluster', () => {
      hostDetailsPage.clusterNameHasExpectedValue();
    });

    it('should show the correct agent version', () => {
      hostDetailsPage.agentVersionHasExpectedValue();
    });

    it('should show the correct architecture', () => {
      hostDetailsPage.architectureHasExpectedValue();
    });

    it('should show the correct IP addresses', () => {
      hostDetailsPage.ipAddressesHasExpectedValue();
    });
  });

  describe('Cluster details for this host should be displayed', () => {
    it(`should show a link to the cluster details view for ${selectedHost.clusterName}`, () => {
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.clickClusterNameLabel();
      hostDetailsPage.validateUrl(`/clusters/${selectedHost.clusterId}`);
    });
  });

  describe('Cloud details for this host should be displayed', () => {
    after(() => {
      hostDetailsPage.restoreHost('azure');
    });

    it('should show Azure cloud details correctly', () => {
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.expectedProviderIsDisplayed('azure');
      hostDetailsPage.expectedVmNameIsDisplayed('azure');
      hostDetailsPage.expectedResourceGroupIsDisplayed('azure');
      hostDetailsPage.expectedLocationIsDisplayed('azure');
      hostDetailsPage.expectedVmSizeIsDisplayed('azure');
      hostDetailsPage.expectedDataDiskNumberIsDisplayed('azure');
      hostDetailsPage.expectedOfferIsDisplayed('azure');
      hostDetailsPage.expectedSkuIsDisplayed('azure');
    });

    it('should show AWS cloud details correctly', () => {
      hostDetailsPage.loadScenario('host-details-aws');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.expectedProviderIsDisplayed('aws');
      hostDetailsPage.expectedInstanceIdIsDisplayed('aws');
      hostDetailsPage.expectedAccountIdIsDisplayed('aws');
      hostDetailsPage.expectedRegionIsDisplayed('aws');
      hostDetailsPage.expectedInstanceTypeIsDisplayed('aws');
      hostDetailsPage.expectedDataDiskNumberIsDisplayed('aws');
      hostDetailsPage.expectedAmiIdIsDisplayed('aws');
      hostDetailsPage.expectedVpcIdIsDisplayed('aws');
    });

    it('should show AWS cloud details correctly when no metadata are available', () => {
      hostDetailsPage.loadScenario('host-details-aws-no-metadata');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.expectedProviderIsDisplayed('aws');
    });

    it('should show GCP cloud details correctly', () => {
      hostDetailsPage.loadScenario('host-details-gcp');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.expectedProviderIsDisplayed('gcp');
      hostDetailsPage.expectedInstanceNameIsDisplayed('gcp');
      hostDetailsPage.expectedProjectIdIsDisplayed('gcp');
      hostDetailsPage.expectedZoneIsDisplayed('gcp');
      hostDetailsPage.expectedMachineTypeIsDisplayed('gcp');
      hostDetailsPage.expectedDiskNumberIsDisplayed('gcp');
      hostDetailsPage.expectedImageIsDisplayed('gcp');
      hostDetailsPage.expectedNetworkIsDisplayed('gcp');
    });

    it('should show KVM cloud details correctly', () => {
      hostDetailsPage.loadScenario('host-details-kvm');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.expectedProviderIsDisplayed('kvm');
    });

    it('should show vmware cloud details correctly', () => {
      hostDetailsPage.loadScenario('host-details-vmware');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.expectedProviderIsDisplayed('vmware');
    });

    it('should show Nutanix cloud details correctly', () => {
      hostDetailsPage.loadScenario('host-details-nutanix');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.expectedProviderIsDisplayed('nutanix');
    });

    it('should display provider not recognized message', () => {
      hostDetailsPage.loadScenario('host-details-unknown');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.notRecognizedProviderIsDisplayed();
    });
  });

  describe('SAP instances for this host should be displayed', () => {
    beforeEach(() => {
      hostDetailsPage.visitSelectedHost();
    });

    it('should show SAP instance data', () => {
      hostDetailsPage.sapSystemsTableDisplaysExpectedData();
    });

    it('should have a correct link to the SAP system', () => {
      hostDetailsPage.sapSystemHasTheExpectedLink();
    });
  });

  describe('SLES subscriptions details for this host should be displayed', () => {
    beforeEach(() => hostDetailsPage.visitSelectedHost());

    it('should show the SLES subscriptions details correctly', () => {
      hostDetailsPage.slesSubscriptionsTableDisplaysExpectedData();
    });
  });

  describe("Trento agent status should be 'Reporting'", () => {
    beforeEach(() => hostDetailsPage.visitSelectedHost());

    it("should show the status as 'Reporting'", () => {
      hostDetailsPage.agentStatusIsReporting();
    });
  });

  describe("Node exporter status should be 'Reporting'", () => {
    beforeEach(() => {
      hostDetailsPage.interceptNodeExporterStatusMockedForProdInstance();
      hostDetailsPage.visitSelectedHost();
    });

    it("should show the status as 'Reporting'", () => {
      hostDetailsPage.nodeExporterStatusIsCorrectlyDisplayed();
    });
  });

  describe('Saptune Summary for this host should be displayed', () => {
    it('should show saptune not installed status', () => {
      hostDetailsPage.loadSaptuneScenario('uninstalled');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.validateSaptuneStatus('uninstalled');
    });

    it('should show saptune unsupported status', () => {
      hostDetailsPage.loadSaptuneScenario('unsupported');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.validateSaptuneStatus('unsupported');
    });

    it('should show saptune compliant status', () => {
      hostDetailsPage.loadSaptuneScenario('compliant');
      hostDetailsPage.visitSelectedHost();
      hostDetailsPage.validateSaptuneStatus('compliant');
    });
  });

  describe('Check executions settings', () => {
    beforeEach(() => {
      hostDetailsPage.apiDeleteChecksSchedule();
      hostDetailsPage.apiSetChecksFrequencySettings();
      hostDetailsPage.visitHostSettings();
    });

    after(() => {
      hostDetailsPage.apiDeleteChecksSchedule();
      hostDetailsPage.apiSetChecksFrequencySettings();
    });

    it('should follow the system setting by default', () => {
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 5 mins',
        '(Uses system setting)'
      );
    });

    it('should save the settings only after a change', () => {
      hostDetailsPage.clickChecksFrequencyEditButton();
      hostDetailsPage.checksFrequencySaveButtonIsDisabled();
      hostDetailsPage.selectChecksFrequency(6, 'Hours');
      hostDetailsPage.checksFrequencySaveButtonIsEnabled();
    });

    it('should set an own frequency', () => {
      hostDetailsPage.clickChecksFrequencyEditButton();
      hostDetailsPage.selectChecksFrequency(6, 'Hours');
      hostDetailsPage.clickChecksFrequencySaveButton();
      hostDetailsPage.checksFrequencySettingsModalIsNotDisplayed();
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 6 hours',
        '(Overrides system setting: Every 5 mins)'
      );
      hostDetailsPage.refresh();
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 6 hours',
        '(Overrides system setting: Every 5 mins)'
      );
    });

    it('should go back to the system setting', () => {
      hostDetailsPage.apiSetChecksSchedule({
        enabled: true,
        frequency: { value: 1, unit: 'week' },
      });
      hostDetailsPage.refresh();
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every week',
        '(Overrides system setting: Every 5 mins)'
      );
      hostDetailsPage.clickChecksFrequencyEditButton();
      hostDetailsPage.clickChecksFrequencyResetButton();
      hostDetailsPage.checksFrequencyFormShows({
        enabled: true,
        value: 5,
        unit: 'Minutes',
      });
      hostDetailsPage.clickChecksFrequencySaveButton();
      hostDetailsPage.checksFrequencySettingsModalIsNotDisplayed();
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 5 mins',
        '(Uses system setting)'
      );
      hostDetailsPage.refresh();
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 5 mins',
        '(Uses system setting)'
      );
    });

    it('should follow a change of the system setting', () => {
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 5 mins',
        '(Uses system setting)'
      );
      hostDetailsPage.apiSetChecksFrequencySettings({
        enabled: true,
        frequency: { value: 6, unit: 'hour' },
      });
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 6 hours',
        '(Uses system setting)'
      );
    });

    it('should keep its own frequency when the system setting changes', () => {
      hostDetailsPage.apiSetChecksSchedule({
        enabled: true,
        frequency: { value: 1, unit: 'week' },
      });
      hostDetailsPage.refresh();
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every week',
        '(Overrides system setting: Every 5 mins)'
      );
      hostDetailsPage.apiSetChecksFrequencySettings({
        enabled: true,
        frequency: { value: 6, unit: 'hour' },
      });
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every week',
        '(Overrides system setting: Every 6 hours)'
      );
    });

    it('should show an error when the settings cannot be saved', () => {
      hostDetailsPage.interceptChecksScheduleUpdateWithServerError();
      hostDetailsPage.clickChecksFrequencyEditButton();
      hostDetailsPage.selectChecksFrequency(6, 'Hours');
      hostDetailsPage.clickChecksFrequencySaveButton();
      hostDetailsPage.checksFrequencyErrorIsDisplayed('Something went wrong.');
      hostDetailsPage.clickChecksFrequencyCloseButton();
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 5 mins',
        '(Uses system setting)'
      );
    });

    it('should reload the settings after a connection error', () => {
      hostDetailsPage.interceptChecksScheduleFetchWithNetworkError();
      hostDetailsPage.refresh();
      hostDetailsPage.checksFrequencyLoadingErrorIsDisplayed();
      hostDetailsPage.clickChecksFrequencyReloadButton();
      hostDetailsPage.checksFrequencyIsTheExpected(
        'Every 5 mins',
        '(Uses system setting)'
      );
    });
  });

  describe('Stale data', () => {
    before(() => {
      hostDetailsPage.startAgentHeartbeat();
      hostDetailsPage.visitSelectedHost();
    });

    beforeEach(() => hostDetailsPage.stopAgentsHeartbeat());

    it('should mark host data as stale when its agent stops reporting', () => {
      hostDetailsPage.hostHealthIsMarkedAsStale();
      hostDetailsPage.hostStaleBannerIsDisplayed();
      hostDetailsPage.agentStatusIsNotReporting();
      hostDetailsPage.sapInstanceRowIsMarkedAsStale();
    });

    it('should mark database data as sync when the agent starts reporting data again', () => {
      hostDetailsPage.startAgentHeartbeat();

      hostDetailsPage.hostHealthIsMarkedInSync();
      hostDetailsPage.hostStaleBannerIsNotDisplayed();
      hostDetailsPage.agentStatusIsReporting();

      hostDetailsPage.markHdpDatabaseAsPresent();

      hostDetailsPage.sapInstanceRowIsMarkedInSync();
    });
  });

  describe('Deregistration', () => {
    beforeEach(() => hostDetailsPage.visitSelectedHost());

    describe('"Clean up" button should be visible only for an unhealthy host', () => {
      it('should not display the "Clean up" button for healthy host', () => {
        hostDetailsPage.cleanUpUnhealthyHostButtonNotVisible();
      });

      it('should show the "Clean up" button once heartbeat is lost and debounce period has elapsed', () => {
        hostDetailsPage.stopAgentsHeartbeat();
        hostDetailsPage.heartbeatFailingToasterIsDisplayed();
        hostDetailsPage.cleanUpUnhealthyHostButtonIsDisplayed();
      });
    });

    describe('"Clean up" button should deregister a host', () => {
      before(() => hostDetailsPage.stopAgentsHeartbeat());

      it('should allow to deregister a host after clean-up confirmation', () => {
        hostDetailsPage.clickCleanUpUnhealthyHostButton();
        hostDetailsPage.cleanUpModalTitleIsDisplayed();
        hostDetailsPage.interceptDeleteHost();
        hostDetailsPage.clickCleanUpConfirmationButton();
        hostDetailsPage.waitForDeleteHostRequest();
        hostDetailsPage.cleanuUpModalIsNotDisplayed();
        hostDetailsPage.cleanedUpHostIsNotDisplayed();
      });
    });
  });

  describe('Forbidden actions', () => {
    beforeEach(() => {
      hostDetailsPage.restoreHost();
      hostDetailsPage.apiDeleteAllUsers();
      hostDetailsPage.logout();
    });

    describe('Check Execution', () => {
      it('should forbid check execution when the correct user abilities are not present in both settings and details', () => {
        hostDetailsPage.apiCreateUserWithoutAbilities();
        hostDetailsPage.apiAcceptAnalyticsEula();
        hostDetailsPage.loginWithoutAbilities();

        hostDetailsPage.visitHostSettings();
        hostDetailsPage.startExecutionButtonIsDisabled();
        hostDetailsPage.notAuthorizedMessageIsDisplayed();

        hostDetailsPage.visitSelectedHost();
        hostDetailsPage.startExecutionButtonIsDisabled();
        hostDetailsPage.notAuthorizedMessageIsDisplayed();
      });

      it('should enable check execution button when the correct user abilities are present', () => {
        hostDetailsPage.apiCreateUserWithHostChecksExecutionAbilities();
        hostDetailsPage.apiAcceptAnalyticsEula();
        hostDetailsPage.loginWithAbilities();

        hostDetailsPage.visitHostSettings();
        hostDetailsPage.startExecutionButtonIsDisabled();
        hostDetailsPage.notAuthorizedMessageIsNotDisplayed();
      });
    });

    describe('Check Selection', () => {
      it('should forbid check selection saving', () => {
        hostDetailsPage.apiCreateUserWithoutAbilities();
        hostDetailsPage.apiAcceptAnalyticsEula();
        hostDetailsPage.loginWithoutAbilities();
        hostDetailsPage.visitHostSettings();
        hostDetailsPage.saveChecksSelectionButtonIsDisabled();
      });

      it('should allow check selection saving', () => {
        hostDetailsPage.apiCreateUserWithChecksSelectionAbilities();
        hostDetailsPage.apiAcceptAnalyticsEula();
        hostDetailsPage.loginWithAbilities();
        hostDetailsPage.visitHostSettings();
        hostDetailsPage.saveChecksSelectionButtonIsEnabled();
      });
    });

    describe('Check executions settings', () => {
      it('should forbid changing the checks frequency', () => {
        hostDetailsPage.apiCreateUserWithoutAbilities();
        hostDetailsPage.apiAcceptAnalyticsEula();
        hostDetailsPage.loginWithoutAbilities();
        hostDetailsPage.visitHostSettings();
        hostDetailsPage.checksFrequencyEditButtonIsDisabled();
      });

      it('should allow changing the checks frequency', () => {
        hostDetailsPage.apiCreateUserWithChecksFrequencyAbilities();
        hostDetailsPage.apiAcceptAnalyticsEula();
        hostDetailsPage.loginWithAbilities();
        hostDetailsPage.visitHostSettings();
        hostDetailsPage.checksFrequencyEditButtonIsEnabled();
      });
    });

    describe('Clean up', () => {
      it('should forbid host clean up', () => {
        hostDetailsPage.stopAgentsHeartbeat();
        hostDetailsPage.apiCreateUserWithoutAbilities();
        hostDetailsPage.apiAcceptAnalyticsEula();
        hostDetailsPage.loginWithoutAbilities();
        hostDetailsPage.visitSelectedHost();
        hostDetailsPage.cleanUpUnhealthyHostButtonIsDisabled();
      });

      it('should allow host clean up', () => {
        hostDetailsPage.stopAgentsHeartbeat();
        hostDetailsPage.apiCreateUserWithHostCleanupAbilities();
        hostDetailsPage.apiAcceptAnalyticsEula();
        hostDetailsPage.loginWithAbilities();
        hostDetailsPage.visitSelectedHost();
        hostDetailsPage.cleanUpUnhealthyHostButtonIsEnabled();
      });
    });
  });
});
