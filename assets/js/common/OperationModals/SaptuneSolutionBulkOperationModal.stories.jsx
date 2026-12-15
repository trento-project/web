// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { action } from 'storybook/actions';

import SaptuneSolutionBulkOperationModal from './SaptuneSolutionBulkOperationModal';

export default {
  title: 'Components/SaptuneSolutionBulkOperationModal',
  component: SaptuneSolutionBulkOperationModal,
  argTypes: {
    hosts: {
      description:
        'Selected hosts, each with id, hostname and optional saptuneStatus (with the applied_solution id)',
      control: { type: 'object' },
    },
    isOpen: {
      description: 'Modal is open',
      control: { type: 'boolean' },
    },
    onRequest: {
      description:
        'Request the operation with the selected Saptune solution family',
      action: 'onRequest',
    },
    onCancel: {
      description: 'Closes the modal',
      action: 'onCancel',
    },
  },
};

export const Default = {
  args: {
    hosts: [
      {
        id: 'host-1',
        hostname: 'vmhana01',
        saptuneStatus: { applied_solution: { id: 'HANA' } },
      },
      { id: 'host-2', hostname: 'vmother' },
      {
        id: 'host-3',
        hostname: 'vmnw01',
        saptuneStatus: { applied_solution: { id: 'S4HANA-APPSERVER' } },
      },
    ],
    isOpen: true,
    onRequest: action('onRequest'),
    onCancel: action('onCancel'),
  },
};
