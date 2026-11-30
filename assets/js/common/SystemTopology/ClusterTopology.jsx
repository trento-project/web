// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { useSelector } from 'react-redux';

import { getSystemTopologies } from '@state/selectors/systemTopology';

import SystemTopologyView from './SystemTopologyView';

function ClusterTopology({ clusterID }) {
  const topologies = useSelector(getSystemTopologies);
  return (
    <SystemTopologyView
      key={clusterID}
      topologies={topologies}
      clusterID={clusterID}
    />
  );
}

export default ClusterTopology;
