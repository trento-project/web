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
  databasesList: { databaseInstances: lists.databaseInstances },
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

  it('puts the SAP systems in the worst health first', () => {
    const lists = demoTopologyLists();
    renderDatabase('hdq-id', {
      ...lists,
      applicationInstances: lists.applicationInstances.map((instance) =>
        instance.sid === 'S4Q' ? { ...instance, status: 'red' } : instance
      ),
    });

    expect(boxesOf('HDQ')).toEqual(['Go to S4Q', 'Go to NWQ']);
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

  it('says so when no SAP system uses the database', () => {
    renderDatabase('lonely-id');

    expect(
      screen.getByText('No SAP system uses this database.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });
});
