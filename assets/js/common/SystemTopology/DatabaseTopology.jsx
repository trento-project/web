// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { shallowEqual, useSelector } from 'react-redux';

import {
  getDatabaseSapSystemIDs,
  getSystemTopologies,
  isSystemTopologyLoading,
} from '@state/selectors/systemTopology';

import SystemTopologyView from './SystemTopologyView';
import TopologyLoader from './TopologyLoader';

function DatabaseTopology({ databaseID }) {
  const topologies = useSelector(getSystemTopologies);
  const sapSystemIDs = useSelector(
    (state) => getDatabaseSapSystemIDs(state, databaseID),
    shallowEqual
  );
  const hasInstances = useSelector(({ databasesList }) =>
    databasesList.databaseInstances.some(
      ({ database_id }) => database_id === databaseID
    )
  );
  const loading = useSelector(isSystemTopologyLoading);

  if (loading) return <TopologyLoader />;

  if (sapSystemIDs.length === 0 && !hasInstances) {
    return (
      <p className="px-4 py-3 text-sm text-gray-500">
        No SAP system uses this database.
      </p>
    );
  }

  return (
    <SystemTopologyView
      key={databaseID}
      topologies={topologies}
      databaseID={databaseID}
      sapSystemIDs={sapSystemIDs}
    />
  );
}

export default DatabaseTopology;
