// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { demoTopologyLists } from '@common/SystemTopology/demoTopology';

import {
  getDatabaseSapSystemIDs,
  getSystemTopologies,
  isSystemTopologyLoading,
} from './systemTopology';

const stateOf = ({
  sapSystems,
  applicationInstances,
  databaseInstances,
  hosts,
  clusters,
}) => ({
  sapSystemsList: { sapSystems, applicationInstances },
  databasesList: { databaseInstances },
  hostsList: { hosts },
  clustersList: { clusters },
});

describe('system topology selectors', () => {
  const state = stateOf(demoTopologyLists());

  describe('isSystemTopologyLoading', () => {
    it.each(['sapSystemsList', 'databasesList', 'hostsList', 'clustersList'])(
      'is loading while %s loads',
      (list) => {
        expect(
          isSystemTopologyLoading({
            ...state,
            [list]: { ...state[list], loading: true },
          })
        ).toBe(true);
      }
    );

    it('is not loading once every list has loaded', () => {
      expect(isSystemTopologyLoading(state)).toBe(false);
    });
  });

  describe('getSystemTopologies', () => {
    it('builds the topology of every SAP system', () => {
      expect(getSystemTopologies(state).systems.map(({ sid }) => sid)).toEqual([
        'BWP',
        'NWD',
        'NWP',
        'NWQ',
        'S4D',
        'S4P',
        'S4Q',
      ]);
    });

    it('builds once per change of the lists', () => {
      expect(getSystemTopologies(state)).toBe(
        getSystemTopologies({ ...state })
      );
      expect(
        getSystemTopologies({
          ...state,
          hostsList: { hosts: [...state.hostsList.hosts] },
        })
      ).not.toBe(getSystemTopologies(state));
    });
  });

  describe('getDatabaseSapSystemIDs', () => {
    it('lists the SAP systems using the database', () => {
      expect(getDatabaseSapSystemIDs(state, 'hdq-id')).toEqual([
        'nwq-id',
        's4q-id',
      ]);
    });

    it('lists the worst SAP system first', () => {
      const lists = demoTopologyLists();
      lists.applicationInstances = lists.applicationInstances.map((instance) =>
        instance.sap_system_id === 's4q-id'
          ? { ...instance, status: 'red' }
          : instance
      );

      expect(getDatabaseSapSystemIDs(stateOf(lists), 'hdq-id')).toEqual([
        's4q-id',
        'nwq-id',
      ]);
    });

    it('lists nothing for an unknown database', () => {
      expect(getDatabaseSapSystemIDs(state, 'missing-id')).toEqual([]);
    });
  });
});
