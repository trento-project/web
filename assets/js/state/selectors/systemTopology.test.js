// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { demoTopologyLists } from '@common/SystemTopology/demoTopology';

import {
  getClusterSapSystemIDs,
  getDatabaseSapSystemIDs,
  getSystemTopologies,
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

  describe('getClusterSapSystemIDs', () => {
    it('lists the SAP systems with an application instance on the cluster', () => {
      expect(getClusterSapSystemIDs(state, 'nwp_cluster-id')).toEqual([
        'nwp-id',
      ]);
    });

    it('lists the SAP systems whose database runs on the cluster', () => {
      const ids = getClusterSapSystemIDs(state, 'hana_cluster_hdp-id');

      expect(ids).toContain('nwp-id');
      ids.forEach((id) => {
        expect(
          state.sapSystemsList.sapSystems.find((system) => system.id === id)
            .database_id
        ).toBe('hdp-id');
      });
    });

    it('lists nothing for a cluster without hosts', () => {
      expect(getClusterSapSystemIDs(state, 'missing-id')).toEqual([]);
    });
  });
});
