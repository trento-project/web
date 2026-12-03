// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { useSelector } from 'react-redux';

import {
  getSystemTopologies,
  isSystemTopologyLoading,
} from '@state/selectors/systemTopology';

import SystemTopologyView from './SystemTopologyView';
import TopologyLoader from './TopologyLoader';

function SystemTopology({ sapSystemID, initialNodeKey = null }) {
  const topologies = useSelector(getSystemTopologies);
  const loading = useSelector(isSystemTopologyLoading);
  if (loading) return <TopologyLoader />;
  if (!topologies.byID[sapSystemID]) return null;
  return (
    <SystemTopologyView
      key={sapSystemID}
      topologies={topologies}
      systemID={sapSystemID}
      initialNodeKey={initialNodeKey}
    />
  );
}

export default SystemTopology;
