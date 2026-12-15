// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { isPermittedAll } from '@lib/model/users';
import {
  HOST_REBOOT,
  SAPTUNE_SOLUTION,
  createOperationPermission,
} from '@lib/operations';

export const getHostsBulkOperations = (onOperationSelected) => [
  {
    value: 'Reboot host',
    running: false,
    disabled: false,
    permitted: ['reboot:host'],
    onClick: () => onOperationSelected(HOST_REBOOT, {}),
  },
  {
    value: 'Apply/Change Saptune solution',
    running: false,
    disabled: false,
    permitted: ['saptune_solution_apply:host', 'saptune_solution_change:host'],
    isPermitted: createOperationPermission(isPermittedAll),
    onClick: () => onOperationSelected(SAPTUNE_SOLUTION, {}),
  },
];
