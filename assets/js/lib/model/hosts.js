// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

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

export const SAPTUNE_SOLUTION_FAMILIES = {
  netweaver: {
    label: 'NetWeaver based solution',
    solutions: ['HANA', 'NETWEAVER', 'NETWEAVER+HANA'],
  },
  s4hana: {
    label: 'S4HANA',
    solutions: ['S4HANA-DBSERVER', 'S4HANA-APPSERVER', 'S4HANA-APP+DB'],
  },
};
