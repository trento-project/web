// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { renderWithRouterMatch, withState } from '@lib/test-utils';
import { demoTopologyLists } from '@common/SystemTopology/demoTopology';

import SapSystemDetails from './SapSystemDetails';

const stateOf = (lists) => ({
  sapSystemsList: {
    sapSystems: lists.sapSystems,
    applicationInstances: lists.applicationInstances,
  },
  databasesList: { databases: [], databaseInstances: lists.databaseInstances },
  hostsList: { hosts: lists.hosts },
  clustersList: { clusters: lists.clusters },
  runningOperations: { operations: {} },
  user: { abilities: [{ name: 'all', resource: 'all' }], timezone: 'UTC' },
});

describe('SapSystemDetails', () => {
  it('shows the topology of the system', () => {
    const [ui] = withState(<SapSystemDetails />, stateOf(demoTopologyLists()));

    renderWithRouterMatch(ui, {
      path: 'sap_systems/:id',
      route: '/sap_systems/nwp-id',
    });

    expect(
      screen.getByRole('heading', { name: 'Topology' })
    ).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /^NWP, / })).toBeInTheDocument();
  });
});
