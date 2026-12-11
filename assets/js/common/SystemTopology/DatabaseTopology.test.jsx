// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

import { renderWithRouter, withState } from '@lib/test-utils';

import { demoTopologyLists } from './demoTopology';
import { DatabaseTopology } from '.';

const stateOf = (lists) => ({
  sapSystemsList: {
    sapSystems: lists.sapSystems,
    applicationInstances: lists.applicationInstances,
  },
  databasesList: {
    databases: lists.databases,
    databaseInstances: lists.databaseInstances,
  },
  hostsList: { hosts: lists.hosts },
  clustersList: { clusters: lists.clusters },
});

const renderDatabase = (databaseID, lists = demoTopologyLists()) => {
  const [ui] = withState(
    <DatabaseTopology databaseID={databaseID} />,
    stateOf(lists)
  );
  return renderWithRouter(ui);
};

const boxesOf = (sid) =>
  within(screen.getByRole('group', { name: new RegExp(`^${sid}, `) }))
    .getAllByRole('link')
    .map((link) => link.getAttribute('aria-label'));

describe('DatabaseTopology', () => {
  it('draws the database with the SAP systems using it', () => {
    renderDatabase('hdq-id');

    expect(
      screen.getByRole('group', { name: 'HDQ topology' })
    ).toBeInTheDocument();
    expect(boxesOf('HDQ')).toEqual(['Go to NWQ', 'Go to S4Q']);
    expect(
      within(
        screen.getByRole('complementary', { name: 'HDQ details' })
      ).getByRole('heading', { name: 'Database HDQ', level: 2 })
    ).toBeInTheDocument();
  });

  it('puts the SAP systems in the worst health of their own first', () => {
    const lists = demoTopologyLists();
    renderDatabase('hdq-id', {
      ...lists,
      sapSystems: lists.sapSystems.map((system) =>
        system.sid === 'S4Q' ? { ...system, health: 'critical' } : system
      ),
      applicationInstances: lists.applicationInstances.map((instance) =>
        instance.sid === 'NWQ' ? { ...instance, status: 'red' } : instance
      ),
    });

    expect(boxesOf('HDQ')).toEqual(['Go to S4Q', 'Go to NWQ']);
  });

  it('shows the health of the database from the store', () => {
    const lists = demoTopologyLists();
    renderDatabase('hdq-id', {
      ...lists,
      databases: lists.databases.map((database) =>
        database.sid === 'HDQ' ? { ...database, health: 'critical' } : database
      ),
    });

    expect(
      screen.getByRole('group', { name: /^HDQ, Critical\. / })
    ).toBeInTheDocument();
  });

  it('shows a loader, and no empty message, while the lists load', () => {
    const lists = demoTopologyLists();
    const [ui] = withState(<DatabaseTopology databaseID="lonely-id" />, {
      ...stateOf(lists),
      databasesList: { databaseInstances: [], loading: true },
    });
    renderWithRouter(ui);

    expect(screen.getByText('Loading topology...')).toBeInTheDocument();
    expect(
      screen.queryByText('No SAP system uses this database.')
    ).not.toBeInTheDocument();
  });

  it('draws the database, without a loader, once the lists have loaded', () => {
    renderDatabase('hdq-id');

    expect(screen.queryByText('Loading topology...')).not.toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'HDQ topology' })
    ).toBeInTheDocument();
  });

  it('draws a database that no SAP system uses, and says so only in the panel', () => {
    const lists = demoTopologyLists();
    renderDatabase('hdp-id', {
      ...lists,
      sapSystems: lists.sapSystems.filter(({ sid }) => sid !== 'NWP'),
      applicationInstances: lists.applicationInstances.filter(
        ({ sid }) => sid !== 'NWP'
      ),
    });
    const tile = within(screen.getByRole('group', { name: /^HDP, / }));

    [
      'Instance HDB00 on vmhdp01',
      'Instance HDB00 on vmhdp02',
      'Host vmhdp01',
      'Host vmhdp02',
    ].forEach((name) =>
      expect(tile.getByRole('button', { name })).toBeInTheDocument()
    );
    expect(tile.queryByRole('link')).not.toBeInTheDocument();
    expect(
      screen.queryByText('No SAP system uses this database.')
    ).not.toBeInTheDocument();
    expect(
      within(
        screen.getByRole('complementary', { name: 'HDP details' })
      ).getByText('Used by no SAP system')
    ).toBeInTheDocument();
  });

  it('says so when no SAP system uses the database', () => {
    renderDatabase('lonely-id');

    expect(
      screen.getByText('No SAP system uses this database.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });
});
