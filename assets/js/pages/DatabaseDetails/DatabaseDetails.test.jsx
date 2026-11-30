// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

import { renderWithRouterMatch, withState } from '@lib/test-utils';
import { databaseFactory } from '@lib/test-utils/factories';
import { demoTopologyLists } from '@common/SystemTopology/demoTopology';

import DatabaseDetails from './DatabaseDetails';

const renderDatabase = (databaseID, databases, { loading = false } = {}) => {
  const lists = demoTopologyLists();
  const [ui] = withState(<DatabaseDetails />, {
    sapSystemsList: {
      sapSystems: lists.sapSystems,
      applicationInstances: lists.applicationInstances,
    },
    databasesList: {
      databases,
      databaseInstances: lists.databaseInstances,
      loading,
    },
    hostsList: { hosts: lists.hosts },
    clustersList: { clusters: lists.clusters },
    runningOperations: { operations: {} },
    user: { abilities: [{ name: 'all', resource: 'all' }], timezone: 'UTC' },
  });

  renderWithRouterMatch(ui, {
    path: 'databases/:id',
    route: `/databases/${databaseID}`,
  });
};

describe('DatabaseDetails', () => {
  it('draws the database with the SAP systems using it', () => {
    renderDatabase('hdq-id', [
      databaseFactory.build({ id: 'hdq-id', sid: 'HDQ' }),
    ]);

    expect(
      screen.queryByRole('group', { name: 'SAP systems' })
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: /^HDQ, / }))
        .getAllByRole('link')
        .map((link) => link.getAttribute('aria-label'))
    ).toEqual(['Go to NWQ', 'Go to S4Q']);
    expect(
      within(
        screen.getByRole('complementary', { name: 'HDQ details' })
      ).getByRole('heading', { name: 'Database HDQ' })
    ).toBeInTheDocument();
  });

  it('shows the topology loader, not the empty message, while the lists load', () => {
    renderDatabase(
      'lonely-id',
      [databaseFactory.build({ id: 'lonely-id', sid: 'LON' })],
      { loading: true }
    );

    expect(screen.getByText('Loading topology...')).toBeInTheDocument();
    expect(
      screen.queryByText('No SAP system uses this database.')
    ).not.toBeInTheDocument();
  });

  it('says so when no SAP system uses the database', () => {
    renderDatabase('lonely-id', [
      databaseFactory.build({ id: 'lonely-id', sid: 'LON' }),
    ]);

    expect(
      screen.getByText('No SAP system uses this database.')
    ).toBeInTheDocument();
  });
});
