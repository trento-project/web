// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import * as sapSystemsOverviewPage from '../pageObject/sap_systems_overview_po';

context('SAP Systems Overview', () => {
  before(() => cy.fleet.reset());

  beforeEach(() => {
    cy.clearAllSessionStorage();
    sapSystemsOverviewPage.visit();
  });

  it('should have expected url', () => {
    sapSystemsOverviewPage.validateUrl();
  });

  describe('Registered SAP Systems should be available in the overview', () => {
    describe('Discovered SID are the expected ones', () => {
      it('should have every expected sid name', () => {
        sapSystemsOverviewPage.expectedSidsAreDisplayed();
      });
    });

    describe('System healths are the expected ones', () => {
      it('should have expected health per system', () => {
        sapSystemsOverviewPage.eachSystemHasExpectedHealth();
      });
    });

    describe('Links to the details page are the expected ones', () => {
      it('should have a working link to each SAP System', () => {
        sapSystemsOverviewPage.eachSystemHasItsExpectedWorkingLink();
      });
    });

    describe('Attached databases are the expected ones', () => {
      it('should show the expected attached database details', () => {
        sapSystemsOverviewPage.eachAttachedDatabaseDetailsAreTheExpected();
      });

      it('should have a working link to each attached HANA database', () => {
        sapSystemsOverviewPage.eachSystemHasItsDatabaseWorkingLink();
      });
    });

    describe('Instances are the expected ones', () => {
      it('should show the expected instances details', () => {
        sapSystemsOverviewPage.instanceDataIsTheExpected();
      });

      it('should have a link to known type clusters', () => {
        sapSystemsOverviewPage.eachHanaInstanceHasItsClusterWorkingLink();
      });

      it('should have a link to the hosts', () => {
        sapSystemsOverviewPage.eachInstanceHasItsHostWorkingLink();
      });
    });

    describe('JAVA system discovery', () => {
      beforeEach(() => {
        sapSystemsOverviewPage.tableDisplaysExpectedAmountOfSystems(3);
        sapSystemsOverviewPage.startJavaSystem();
      });

      after(() => sapSystemsOverviewPage.apiDeregisterJavaSystems());

      it('should discover a JAVA system', () => {
        sapSystemsOverviewPage.javaSystemIsDiscoveredCorrectly();
      });
    });
  });

  describe('Persistent filters', () => {
    const sid = 'NWP';
    const anotherSid = 'NWQ';

    it('should update the URL with filter params when a filter is selected', () => {
      sapSystemsOverviewPage.selectSidFilter(sid);

      cy.url().should('contain', `sid=${sid}`);
      sapSystemsOverviewPage.sapSystemsListedAre(1);
    });

    it('should preserve filters when coming back to sap systems view', () => {
      sapSystemsOverviewPage.selectSidFilter(sid);
      sapSystemsOverviewPage.sapSystemsListedAre(1);

      sapSystemsOverviewPage.goNavigationMenuItem('Dashboard');
      sapSystemsOverviewPage.pageTitleIsCorrectlyDisplayed('At a glance');
      sapSystemsOverviewPage.goNavigationMenuItem('SAP Systems');

      cy.url().should('contain', `sid=${sid}`);
      sapSystemsOverviewPage.sapSystemsListedAre(1);
    });

    it('should preserve filters when the sap systems sidebar entry is clicked from the sap systems view', () => {
      sapSystemsOverviewPage.selectSidFilter(sid);
      sapSystemsOverviewPage.sapSystemsListedAre(1);

      sapSystemsOverviewPage.goNavigationMenuItem('SAP Systems');

      cy.url().should('contain', `sid=${sid}`);
      sapSystemsOverviewPage.sapSystemsListedAre(1);
    });

    it('should preserve filters when reloading sap systems view', () => {
      sapSystemsOverviewPage.selectSidFilter(sid);
      sapSystemsOverviewPage.sapSystemsListedAre(1);

      sapSystemsOverviewPage.visit();

      cy.url().should('contain', `sid=${sid}`);
      sapSystemsOverviewPage.sapSystemsListedAre(1);
    });

    it('should preserve the selected items per page when reloading sap systems view', () => {
      sapSystemsOverviewPage.selectItemsPerPage(20);
      cy.url().should('contain', 'itemsPerPage=20');

      sapSystemsOverviewPage.visit();

      cy.url().should('contain', 'itemsPerPage=20');
      sapSystemsOverviewPage.selectedItemsPerPageIs(20);
    });

    it('should render filtered results when visiting a URL with filter params overriding previous filters', () => {
      sapSystemsOverviewPage.selectSidFilter(sid);
      sapSystemsOverviewPage.sapSystemsListedAre(1);

      sapSystemsOverviewPage.visit(`sid=${anotherSid}`);

      cy.url().should('contain', `sid=${anotherSid}`);
      sapSystemsOverviewPage.nwqSystemIsDisplayed();
      sapSystemsOverviewPage.nwpSystemIsNotDisplayed();
    });
  });

  describe('SAP Systems Tagging', () => {
    beforeEach(() => sapSystemsOverviewPage.apiRemoveAllSapSystemsTags());

    describe('Add tag to SAP System', () => {
      it('should tag SAP System', () => {
        sapSystemsOverviewPage.tagSapSystems();
      });
    });
  });

  describe('Health and statuses are updated', () => {
    // A SAP system shows the worst health of its instances, and each status
    // test changes a different instance. In this order each status still wins
    // over the ones before it, so the tests need no reset between them.
    ['GREEN', 'YELLOW', 'RED', 'GRAY'].forEach((status, index) => {
      it(`should have expected health in SAP system and instance when a ${status} status is received`, () => {
        sapSystemsOverviewPage.expandNwdSapSystem();
        sapSystemsOverviewPage.nwdInstanceReportsStatus(status);
        sapSystemsOverviewPage.instanceHasItsStatusCorrectlyUpdated(
          status,
          index
        );
      });
    });

    describe('HANA instance', () => {
      // The GRAY instance of the previous test would make the system health unknown.
      before(() => cy.fleet.reset());

      it('should have RED health in SAP system when HANA instance with RED status is received', () => {
        sapSystemsOverviewPage.expandNwdSapSystem();
        sapSystemsOverviewPage.hddPrimaryReportsRedStatus();
        sapSystemsOverviewPage.sapSystemHealthChangesToRedAsExpected();
      });
    });
  });

  describe('SAP diagnostics agent', () => {
    it('should skip SAP diagnostics agent discovery visualization', () => {
      sapSystemsOverviewPage.startSapDiagnosticsAgent();
      sapSystemsOverviewPage.sapDiagnosticsAgentDiscoveryVisualizationIsSkipped();
    });
  });

  describe('Move application instance', () => {
    beforeEach(() => {
      sapSystemsOverviewPage.systemNwdIsVisible();
      sapSystemsOverviewPage.expandSystemToRemove();
    });

    it('should move a clustered application instance', () => {
      sapSystemsOverviewPage.moveClusteredApplicationInstance();
      sapSystemsOverviewPage.systemApplicationLayerRowsAreTheExpected(4);
      sapSystemsOverviewPage.movedSystemIsNotDisplayed();
    });

    it('should register a new instance with an already existing instance number, when the application instance is not clustered', () => {
      sapSystemsOverviewPage.cleanUpButtonIsNotDisplayed();
      sapSystemsOverviewPage.installApplicationInstanceOnAnotherHost();
      sapSystemsOverviewPage.systemApplicationLayerRowsAreTheExpected(5);
      sapSystemsOverviewPage.uninstallApplicationInstanceFromAnotherHost();
      sapSystemsOverviewPage.cleanUpButtonIsDisplayed();
      sapSystemsOverviewPage.deregisterInstance();
    });
  });

  describe('Deregistration', () => {
    it('should not display SAP System after deregistering the primary instance', () => {
      sapSystemsOverviewPage.nwpSystemIsDisplayed();
      sapSystemsOverviewPage.apiDeregisterNwpHost();
      sapSystemsOverviewPage.nwpSystemIsNotDisplayed();
    });

    it('should not display SAP System after deregistering the instance running the messageserver', () => {
      sapSystemsOverviewPage.nwqSystemIsDisplayed();
      sapSystemsOverviewPage.apiDeregisterNwqHost();
      sapSystemsOverviewPage.nwqSystemIsNotDisplayed();
    });

    it('should not display SAP System after deregistering both application instances', () => {
      sapSystemsOverviewPage.sapSystemNwdIsDisplayed();
      sapSystemsOverviewPage.apiDeregisterNwdInstances();
      sapSystemsOverviewPage.sapSystemNwdIsNotDisplayed();
    });

    describe('Restore deregistered host', () => {
      beforeEach(() => {
        sapSystemsOverviewPage.startNwdSystemAgents();
        sapSystemsOverviewPage.apiDeregisterNwdInstances();
      });

      it('should show host registered again after restoring it', () => {
        sapSystemsOverviewPage.startNwdSystemAgents();
        sapSystemsOverviewPage.sapSystemNwdIsDisplayed();
      });
    });
  });

  describe('Instance deregistration', () => {
    // The first test restores the instance that it marks absent, so only the
    // second one needs the state of the first one.
    before(() => cy.fleet.reset());

    beforeEach(() => {
      sapSystemsOverviewPage.sapSystemNwdIsDisplayed();
      sapSystemsOverviewPage.expandNwdSapSystem();
    });

    it('should mark an instance as absent and restore it as present on received respective discovery messages', () => {
      sapSystemsOverviewPage.markNwdInstance01Absent();
      sapSystemsOverviewPage.nwdInstance01CleanUpButtonIsVisible();
      sapSystemsOverviewPage.markNwdInstance01Present();
      sapSystemsOverviewPage.nwdInstance01CleanUpButtonIsNotVisible();
    });

    it('should deregister an application instance', () => {
      sapSystemsOverviewPage.systemApplicationLayerRowsAreTheExpected(4);
      sapSystemsOverviewPage.markNwdInstance01Absent();
      sapSystemsOverviewPage.clickNwdInstance01CleanUpButton();
      sapSystemsOverviewPage.clickCleanUpModalConfirmationButton();
      sapSystemsOverviewPage.systemApplicationLayerRowsAreTheExpected(3);
    });

    it('should deregister the SAP system after deregistering an absent messageserver', () => {
      sapSystemsOverviewPage.systemNwdIsVisible();
      sapSystemsOverviewPage.markNwdMessageServerAbsent();
      sapSystemsOverviewPage.clickNwdInstance00CleanUpButton();
      sapSystemsOverviewPage.clickCleanUpModalConfirmationButton();
      sapSystemsOverviewPage.systemNwdIsNotDisplayed();
    });
  });

  describe('Stale data', () => {
    before(() => cy.fleet.reset());

    beforeEach(() => sapSystemsOverviewPage.expandNwdSapSystem());

    it('should mark SAP system data as stale when an agent composing the system stops reporting', () => {
      sapSystemsOverviewPage.stopNwdSystemAgent();
      sapSystemsOverviewPage.nwdSystemDataIsMarkedAsStale();
      sapSystemsOverviewPage.nwdSystemInstanceRowIsMarkedAsStale();
    });

    it('should mark SAP system data as sync when the agent starts reporting data again', () => {
      sapSystemsOverviewPage.startNwdSystemAgent();
      sapSystemsOverviewPage.nwdSystemDataIsMarkedInSync();
      sapSystemsOverviewPage.nwdSystemInstanceRowIsMarkedInSync();
    });

    it('should mark SAP system data as stale when an agent with a database instance composing the system stops reporting', () => {
      sapSystemsOverviewPage.stopHddDatabaseAgent();
      sapSystemsOverviewPage.nwdSystemDataIsMarkedAsStale();
      sapSystemsOverviewPage.hddDatabaseInstanceRowIsMarkedAsStale();
    });

    it('should mark SAP system data as sync when the agent with a database instance starts reporting data again', () => {
      sapSystemsOverviewPage.startHddDatabaseAgent();
      sapSystemsOverviewPage.nwdSystemDataIsMarkedInSync();
      sapSystemsOverviewPage.hddDatabaseInstanceRowIsMarkedInSync();
    });
  });

  describe('Forbidden actions', () => {
    beforeEach(() => {
      sapSystemsOverviewPage.apiRemoveAllSapSystemsTags();
      sapSystemsOverviewPage.apiSetTagNwdSystem();
      sapSystemsOverviewPage.apiDeleteAllUsers();
      sapSystemsOverviewPage.logout();
    });

    describe('Tag creation', () => {
      it('it should prevent a tag update when the user abilities are not compliant', () => {
        sapSystemsOverviewPage.apiCreateUserWithoutAbilities();
        sapSystemsOverviewPage.apiAcceptAnalyticsEula();
        sapSystemsOverviewPage.loginWithoutAbilities();
        sapSystemsOverviewPage.visit();
        sapSystemsOverviewPage.addTagButtonIsDisabled();
        sapSystemsOverviewPage.existentTagCannotBeModified();
      });

      it('it should allow a tag update when the user abilities are compliant', () => {
        sapSystemsOverviewPage.apiCreateUserWithSapSystemTagsAbility();
        sapSystemsOverviewPage.apiAcceptAnalyticsEula();
        sapSystemsOverviewPage.loginWithAbilities();
        sapSystemsOverviewPage.visit();
        sapSystemsOverviewPage.addTagButtonIsEnabled();
        sapSystemsOverviewPage.existentTagCanBeModified();
      });
    });

    describe('Application instance clean up', () => {
      beforeEach(() =>
        sapSystemsOverviewPage.prepareApplicationInstanceCleanUp()
      );

      it('should forbid application instance clean up', () => {
        sapSystemsOverviewPage.apiCreateUserWithoutAbilities();
        sapSystemsOverviewPage.apiAcceptAnalyticsEula();
        sapSystemsOverviewPage.loginWithoutAbilities();
        sapSystemsOverviewPage.visit();
        sapSystemsOverviewPage.cleanUpButonIsDisabled();
      });

      it('should allow application instance clean up', () => {
        sapSystemsOverviewPage.apiCreateUserWithAppInstanceCleanUpAbility();
        sapSystemsOverviewPage.apiAcceptAnalyticsEula();
        sapSystemsOverviewPage.loginWithAbilities();
        sapSystemsOverviewPage.visit();
        sapSystemsOverviewPage.cleanUpButonIsEnabled();
      });
    });

    describe('Database instance clean up', () => {
      before(() => {
        sapSystemsOverviewPage.prepareDatabaseInstanceCleanUp();
      });

      it('should forbid database instance cleanUp', () => {
        sapSystemsOverviewPage.apiCreateUserWithoutAbilities();
        sapSystemsOverviewPage.apiAcceptAnalyticsEula();
        sapSystemsOverviewPage.loginWithoutAbilities();

        sapSystemsOverviewPage.visit();
        sapSystemsOverviewPage.cleanUpButonIsDisabled();
      });

      it('should allow database instance clean up', () => {
        sapSystemsOverviewPage.apiCreateUserWithDatabaseCleanUpAbility();
        sapSystemsOverviewPage.apiAcceptAnalyticsEula();
        sapSystemsOverviewPage.loginWithAbilities();
        sapSystemsOverviewPage.visit();
        sapSystemsOverviewPage.cleanUpButonIsEnabled();
      });
    });
  });
});
