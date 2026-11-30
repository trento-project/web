// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { createSelector } from '@reduxjs/toolkit';
import { sortBy, uniq } from 'lodash';

import { RANK, buildTopologies } from '@common/SystemTopology/model';

export const getSystemTopologies = createSelector(
  [
    (state) => state.sapSystemsList.sapSystems,
    (state) => state.sapSystemsList.applicationInstances,
    (state) => state.databasesList.databaseInstances,
    (state) => state.hostsList.hosts,
    (state) => state.clustersList.clusters,
  ],
  (sapSystems, applicationInstances, databaseInstances, hosts, clusters) =>
    buildTopologies({
      sapSystems,
      applicationInstances,
      databaseInstances,
      hosts,
      clusters,
    })
);

const worstFirst = (state, ids) => {
  const { byID } = getSystemTopologies(state);
  return sortBy(
    ids.filter((id) => byID[id]),
    [(id) => -RANK[byID[id].health], (id) => byID[id].sid]
  );
};

export const getDatabaseSapSystemIDs = (state, databaseID) =>
  worstFirst(
    state,
    getSystemTopologies(state)
      .systems.filter(({ databaseID: id }) => id === databaseID)
      .map(({ id }) => id)
  );

export const getClusterSapSystemIDs = (state, clusterID) => {
  const hostIDs = new Set(
    state.hostsList.hosts
      .filter(({ cluster_id: id }) => id === clusterID)
      .map(({ id }) => id)
  );
  const onClusterHosts = ({ host_id: id }) => hostIDs.has(id);

  const fromApplication = state.sapSystemsList.applicationInstances
    .filter(onClusterHosts)
    .map(({ sap_system_id: id }) => id);
  const databaseIDs = new Set(
    state.databasesList.databaseInstances
      .filter(onClusterHosts)
      .map(({ database_id: id }) => id)
  );
  const fromDatabase = state.sapSystemsList.sapSystems
    .filter(({ database_id: id }) => databaseIDs.has(id))
    .map(({ id }) => id);

  return worstFirst(state, uniq([...fromApplication, ...fromDatabase]));
};
