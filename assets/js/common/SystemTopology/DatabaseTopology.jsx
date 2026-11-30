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
  const loading = useSelector(isSystemTopologyLoading);

  if (loading) return <TopologyLoader />;

  if (sapSystemIDs.length === 0)
    return <p>No SAP system uses this database.</p>;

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
