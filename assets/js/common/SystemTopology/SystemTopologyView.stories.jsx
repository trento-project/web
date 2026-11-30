// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { MemoryRouter } from 'react-router';
import { userEvent, within } from 'storybook/test';

import { buildTopologies } from './model';
import { demoMultiSidLists, demoTopologyLists } from './demoTopology';
import SystemTopologyView from './SystemTopologyView';

const topologies = buildTopologies(demoTopologyLists());

export default {
  title: 'Components/SystemTopology',
  component: SystemTopologyView,
  decorators: [
    (Story) => (
      <MemoryRouter>
        <div className="p-4 bg-gray-100">
          <Story />
        </div>
      </MemoryRouter>
    ),
  ],
  argTypes: {
    topologies: {
      description:
        'The topologies of all SAP systems with the things to fix, as built by buildTopologies',
      control: { type: 'object' },
    },
    systemID: {
      description: 'Identifier of the SAP system to show',
      control: { type: 'select' },
      options: topologies.systems.map(({ id }) => id),
    },
    initialNodeKey: {
      description:
        'Key of the piece in focus at first, for example tier:db, hosts or host:<host id>',
      control: { type: 'text' },
    },
    databaseID: {
      description:
        'Identifier of a database to draw it with the SAP systems using it, instead of one SAP system',
      control: { type: 'text' },
    },
    sapSystemIDs: {
      description:
        'Identifiers of the SAP systems using the database, in the order of their boxes',
      control: { type: 'object' },
    },
    clusterID: {
      description:
        'Identifier of a cluster to draw it with its nodes and what it protects, instead of one SAP system',
      control: { type: 'text' },
    },
  },
  args: {
    topologies,
    systemID: 'nwp-id',
    initialNodeKey: null,
  },
};

export const Default = {};

export const HostInFocus = {
  args: {
    initialNodeKey: 'host:vmnwp02-id',
  },
};

export const SharedDatabase = {
  args: {
    systemID: 'nwq-id',
  },
};

export const DatabaseView = {
  args: {
    databaseID: 'hdq-id',
    sapSystemIDs: ['nwq-id', 's4q-id'],
  },
};

export const HanaClusterView = {
  args: {
    clusterID: 'hana_cluster_hdp-id',
  },
};

export const AscsErsClusterView = {
  args: {
    clusterID: 'nwp_cluster-id',
  },
};

export const MultiSidClusterView = {
  args: {
    topologies: buildTopologies(demoMultiSidLists()),
    clusterID: 'nwp_cluster-id',
  },
};

export const ProblemInFocus = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: /^NWP ERS 10, critical/ })
    );
  },
};
