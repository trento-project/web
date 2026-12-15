// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { invertBy } from 'lodash';
import { pipe, getOr, find, some } from 'lodash/fp';

const getUnitFileState = (host, unit) =>
  pipe(
    getOr([], 'systemd_units'),
    find({ name: unit }),
    getOr('unknown', 'unit_file_state')
  )(host);

export const canEnableUnit = (host, unit) =>
  getUnitFileState(host, unit) === 'disabled';

export const canDisableUnit = (host, unit) =>
  getUnitFileState(host, unit) === 'enabled';

// isOnlineInCluster returns true if the host in the cluster has
// a status that is not Offline: Online, Maintenance, Pending, etc
export const isOnlineInCluster = (host) =>
  getOr('Offline', 'status', host) !== 'Offline';

export const isHeartbeatPassing = ({ heartbeat }) => heartbeat === 'passing';

export const isSomeHostHeartbeatPassing = some({ heartbeat: 'passing' });

export const getDefaultHealthDetails = () => {
  return {
    checks_health: { value: 'unknown' },
    saptune_health: { value: 'unknown' },
    software_updates_discovery_health: { value: 'unknown' },
  };
};

export const SAPTUNE_SOLUTION_FAMILY = {
  NETWEAVER: 'netweaver',
  S4HANA: 's4hana',
};

export const SAPTUNE_SOLUTION_FAMILY_LABEL = {
  [SAPTUNE_SOLUTION_FAMILY.NETWEAVER]: 'NetWeaver based solution',
  [SAPTUNE_SOLUTION_FAMILY.S4HANA]: 'S4HANA',
};

export const SAPTUNE_SOLUTION_TO_FAMILY = {
  HANA: SAPTUNE_SOLUTION_FAMILY.NETWEAVER,
  NETWEAVER: SAPTUNE_SOLUTION_FAMILY.NETWEAVER,
  'NETWEAVER+HANA': SAPTUNE_SOLUTION_FAMILY.NETWEAVER,
  'S4HANA-DBSERVER': SAPTUNE_SOLUTION_FAMILY.S4HANA,
  'S4HANA-APPSERVER': SAPTUNE_SOLUTION_FAMILY.S4HANA,
  'S4HANA-APP+DB': SAPTUNE_SOLUTION_FAMILY.S4HANA,
};

export const SAPTUNE_SOLUTIONS_BY_FAMILY = invertBy(SAPTUNE_SOLUTION_TO_FAMILY);
