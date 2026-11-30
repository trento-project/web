// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';

import { screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { withState, renderWithRouterMatch } from '@lib/test-utils';

import { clusterFactory } from '@lib/test-utils/factories';
import { demoTopologyLists } from '@common/SystemTopology/demoTopology';

import ClusterDetailsPage from './ClusterDetailsPage';

describe('ClusterDetails ClusterDetailsPage component', () => {
  it.each([
    {
      type: 'hana_scale_up',
      label: 'HANA Scale Up Perf. Opt.',
      scenario: 'performance_optimized',
    },
    {
      type: 'hana_scale_up',
      label: 'HANA Scale Up Cost Opt.',
      scenario: 'cost_optimized',
    },
    {
      type: 'ascs_ers',
      label: 'ASCS/ERS',
      scenario: 'unknwon',
    },
    {
      type: 'unknwon',
      label: 'Unknown cluster type',
      scenario: 'unknwon',
    },
  ])(
    'should display the $type details based on cluster type',
    ({ type, label, scenario }) => {
      const cluster = clusterFactory.build({
        type,
        details: { hana_scenario: scenario },
      });
      const initialState = {
        clustersList: { clusters: [cluster] },
        hostsList: { hosts: [] },
        sapSystemsList: { sapSystems: [], applicationInstances: [] },
        databasesList: { databases: [], databaseInstances: [] },
        lastExecutions: {
          [cluster.id]: { data: null, loading: false, error: null },
        },
        catalog: { data: null, loading: false, error: null },
        user: {
          abilities: [{ name: 'all', resource: 'all' }],
        },
      };

      const [statefulClusterDetailsPage, _] = withState(
        <ClusterDetailsPage />,
        initialState
      );

      renderWithRouterMatch(statefulClusterDetailsPage, {
        path: 'clusters/:clusterID',
        route: `/clusters/${cluster.id}`,
      });

      expect(
        screen.getByText(label, { ignore: 'script, style, svg *' })
      ).toBeInTheDocument();
    }
  );

  describe('topology', () => {
    const renderPage = (clusterID, lists) => {
      const [ui] = withState(<ClusterDetailsPage />, {
        clustersList: { clusters: lists.clusters },
        hostsList: { hosts: lists.hosts },
        sapSystemsList: {
          sapSystems: lists.sapSystems,
          applicationInstances: lists.applicationInstances,
        },
        databasesList: {
          databases: [],
          databaseInstances: lists.databaseInstances,
        },
        lastExecutions: {
          [clusterID]: { data: null, loading: false, error: null },
        },
        catalog: { data: null, loading: false, error: null },
        runningOperations: { operations: {} },
        user: { abilities: [{ name: 'all', resource: 'all' }] },
      });

      return renderWithRouterMatch(ui, {
        path: 'clusters/:clusterID',
        route: `/clusters/${clusterID}`,
      });
    };

    const topologyOf = (name) =>
      screen.getByRole('group', { name: `${name} topology` });

    it('draws the cluster view of an ASCS/ERS cluster', () => {
      renderPage('nwp_cluster-id', demoTopologyLists());

      expect(
        screen.getByRole('heading', { name: 'Topology' })
      ).toBeInTheDocument();
      expect(
        within(topologyOf('nwp_cluster')).getByRole('link', {
          name: 'Go to NWP',
        })
      ).toBeInTheDocument();
      expect(
        within(
          screen.getByRole('complementary', { name: 'nwp_cluster details' })
        ).getByRole('heading', { name: 'nwp_cluster', level: 2 })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('group', { name: 'SAP systems' })
      ).not.toBeInTheDocument();
    });

    it('draws the cluster view of a HANA cluster', () => {
      renderPage('hana_cluster_hdp-id', demoTopologyLists());

      expect(
        within(topologyOf('hana_cluster_hdp')).getByRole('link', {
          name: 'Go to HDP',
        })
      ).toBeInTheDocument();
      expect(
        within(topologyOf('hana_cluster_hdp')).getByRole('button', {
          name: 'Host vmhdp01',
        })
      ).toBeInTheDocument();
    });

    it('links no topology piece to the cluster page it is on', () => {
      const { container } = renderPage('nwp_cluster-id', demoTopologyLists());

      expect(
        [...container.querySelectorAll('a')].map((link) =>
          link.getAttribute('href')
        )
      ).not.toContain('/clusters/nwp_cluster-id');
    });

    it('draws a cluster that runs no known SAP system', () => {
      const lonely = clusterFactory.build({ type: 'ascs_ers' });
      const lists = demoTopologyLists();

      renderPage(lonely.id, {
        ...lists,
        clusters: [...lists.clusters, lonely],
      });

      expect(
        screen.getByRole('heading', { name: 'Topology' })
      ).toBeInTheDocument();
      expect(topologyOf(lonely.name)).toBeInTheDocument();
    });

    it('shows no topology for a cluster of unknown type', () => {
      const unknown = clusterFactory.build({ type: 'unknown' });
      const lists = demoTopologyLists();

      renderPage(unknown.id, {
        ...lists,
        clusters: [...lists.clusters, unknown],
      });

      expect(screen.getByText('Unknown cluster type')).toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'Topology' })
      ).not.toBeInTheDocument();
    });
  });
});
