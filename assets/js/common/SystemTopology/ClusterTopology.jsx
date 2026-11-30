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

function ClusterTopology({ clusterID }) {
  const topologies = useSelector(getSystemTopologies);
  const loading = useSelector(isSystemTopologyLoading);
  if (loading) return <TopologyLoader />;
  return (
    <SystemTopologyView
      key={clusterID}
      topologies={topologies}
      clusterID={clusterID}
    />
  );
}

export default ClusterTopology;
