// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { renderWithRouter, withState } from '@lib/test-utils';
import { healthSummaryFactory } from '@lib/test-utils/factories';
import { demoTopologyLists } from '@common/SystemTopology/demoTopology';

import { HomeHealthSummaryPage } from './HomeHealthSummaryPage';

describe('HomeHealthSummaryPage', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('expands a row into the topology of its SAP system', async () => {
    const user = userEvent.setup();
    const lists = demoTopologyLists();
    const state = {
      user: { timezone: 'UTC' },
      sapSystemsHealthSummary: {
        loading: false,
        sapSystemsHealth: [
          healthSummaryFactory.build({ id: 'nwp-id', sid: 'NWP' }),
        ],
      },
      sapSystemsList: {
        sapSystems: lists.sapSystems,
        applicationInstances: lists.applicationInstances,
      },
      databasesList: { databaseInstances: lists.databaseInstances },
      hostsList: { hosts: lists.hosts },
      clustersList: { clusters: lists.clusters },
    };

    renderWithRouter(withState(<HomeHealthSummaryPage />, state)[0]);

    expect(screen.queryByRole('group', { name: /^NWP, / })).toBeNull();

    await user.click(screen.getByLabelText('collapsible-icon-cell'));

    expect(screen.getByRole('group', { name: /^NWP, / })).toBeInTheDocument();
  });
});
