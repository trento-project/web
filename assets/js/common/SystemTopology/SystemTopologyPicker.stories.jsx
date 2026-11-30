// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { userEvent, within } from 'storybook/test';

import { withState } from '@lib/test-utils';

import { demoTopologyLists } from './demoTopology';
import SystemTopologyPicker from './SystemTopologyPicker';

const lists = demoTopologyLists();
const [, store] = withState(null, {
  sapSystemsList: {
    sapSystems: lists.sapSystems,
    applicationInstances: lists.applicationInstances,
  },
  databasesList: { databaseInstances: lists.databaseInstances },
  hostsList: { hosts: lists.hosts },
  clustersList: { clusters: lists.clusters },
});

export default {
  title: 'Components/SystemTopologyPicker',
  component: SystemTopologyPicker,
  decorators: [
    (Story) => (
      <Provider store={store}>
        <MemoryRouter>
          <div className="p-4 bg-gray-100">
            <Story />
          </div>
        </MemoryRouter>
      </Provider>
    ),
  ],
  argTypes: {
    sapSystemIDs: {
      description: 'Identifiers of the SAP systems to choose from, in order',
      control: { type: 'object' },
    },
    initialNodeKey: {
      description: 'Key of the piece in focus at first, for example tier:db',
      control: { type: 'text' },
    },
    emptyMessage: {
      description: 'Text shown when there is no SAP system',
      control: { type: 'text' },
    },
  },
  args: {
    sapSystemIDs: ['nwp-id', 'nwq-id', 's4q-id'],
    initialNodeKey: null,
    emptyMessage: 'No SAP system uses this',
  },
};

export const Default = {};

export const OneSystem = { args: { sapSystemIDs: ['nwp-id'] } };

export const NoSystems = { args: { sapSystemIDs: [] } };

export const PickSecondSystem = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: /NWQ/ })
    );
  },
};
