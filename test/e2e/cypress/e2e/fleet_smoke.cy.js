// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

// Calls each cy.fleet command once against the barbecue fleet.
// Temporary: it goes away before the e2e tests on barbecue leave draft.

const host = 'vmhdbprd01';

describe('Fleet commands', () => {
  it('runs a library action with parameters', () => {
    cy.fleet
      .act('saptune-solution', { host, solution: 'HANA' })
      .should('be.an', 'object');
  });

  it('sets one value of the fleet model', () => {
    cy.fleet
      .set(`hosts[name=${host}].saptune.solution`, 'S4HANA-DBSERVER')
      .should('be.an', 'object');
  });

  it('stops the agent of a host', () => {
    cy.fleet.stopAgent(host).its('stopped').should('include', host);
  });

  it('starts the agent of a host', () => {
    cy.fleet.startAgent(host).its('started').should('include', host);
  });

  it('resets the fleet to its base', () => {
    cy.fleet.reset().should('be.an', 'object');
  });
});
