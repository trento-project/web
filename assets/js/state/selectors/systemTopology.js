// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { createSelector } from '@reduxjs/toolkit';
import { sortBy } from 'lodash';

import { RANK, buildTopologies } from '@common/SystemTopology/model';

export const isSystemTopologyLoading = createSelector(
  [
    (state) => state.sapSystemsList.loading,
    (state) => state.databasesList.loading,
    (state) => state.hostsList.loading,
    (state) => state.clustersList.loading,
  ],
  (...loading) => loading.some(Boolean)
);

export const getSystemTopologies = createSelector(
  [
    (state) => state.sapSystemsList.sapSystems,
    (state) => state.sapSystemsList.applicationInstances,
    (state) => state.databasesList.databaseInstances,
    (state) => state.databasesList.databases,
    (state) => state.hostsList.hosts,
    (state) => state.clustersList.clusters,
  ],
  (
    sapSystems,
    applicationInstances,
    databaseInstances,
    databases,
    hosts,
    clusters
  ) =>
    buildTopologies({
      sapSystems,
      applicationInstances,
      databaseInstances,
      databases,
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
