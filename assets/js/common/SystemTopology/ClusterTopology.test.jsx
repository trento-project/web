// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

import { renderWithRouter, withState } from '@lib/test-utils';

import { demoTopologyLists } from './demoTopology';
import { ClusterTopology } from '.';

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

const renderCluster = (clusterID, lists = demoTopologyLists()) => {
  const [ui] = withState(
    <ClusterTopology clusterID={clusterID} />,
    stateOf(lists)
  );
  return renderWithRouter(ui);
};

describe('ClusterTopology', () => {
  it('draws the cluster from the store', () => {
    renderCluster('hana_cluster_hdp-id');

    expect(
      screen.getByRole('group', { name: 'hana_cluster_hdp topology' })
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole('complementary', { name: 'hana_cluster_hdp details' })
      ).getByRole('heading', { name: 'hana_cluster_hdp', level: 2 })
    ).toBeInTheDocument();
  });

  it('draws a cluster whose database no SAP system uses', () => {
    const lists = demoTopologyLists();
    renderCluster('hana_cluster_hdp-id', {
      ...lists,
      sapSystems: lists.sapSystems.filter(({ sid }) => sid !== 'NWP'),
      applicationInstances: lists.applicationInstances.filter(
        ({ sid }) => sid !== 'NWP'
      ),
    });

    expect(
      within(
        screen.getByRole('group', { name: /^hana_cluster_hdp, / })
      ).getByRole('link', { name: 'Go to HDP' })
    ).toBeInTheDocument();
  });

  it('shows a loader instead of the cluster while the lists load', () => {
    const lists = demoTopologyLists();
    const [ui] = withState(
      <ClusterTopology clusterID="hana_cluster_hdp-id" />,
      {
        ...stateOf(lists),
        clustersList: { clusters: lists.clusters, loading: true },
      }
    );
    renderWithRouter(ui);

    expect(screen.getByText('Loading topology...')).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('shows no loader once the lists have loaded', () => {
    renderCluster('hana_cluster_hdp-id');

    expect(screen.queryByText('Loading topology...')).not.toBeInTheDocument();
  });

  it('draws nothing for an unknown cluster', () => {
    const { container } = renderCluster('unknown-id');

    expect(container).toBeEmptyDOMElement();
  });
});
