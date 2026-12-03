// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { format } from 'date-fns';

const day = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : format(date, 'yyyy-MM-dd');
};

const saptuneFacet = (status) => {
  switch (status?.tuning_state) {
    case 'compliant':
      return { health: 'passing', text: 'Compliant' };
    case 'not compliant':
      return { health: 'warning', text: 'Not compliant' };
    case 'not tuned':
      return { health: 'unknown', text: 'Not tuned' };
    default:
      return { health: 'unknown', text: 'No saptune data' };
  }
};

const subscriptionFacet = ([subscription] = []) =>
  subscription
    ? {
        health: subscription.status === 'Registered' ? 'passing' : 'warning',
        text: subscription.expires_at
          ? `${subscription.status}, until ${day(subscription.expires_at)}`
          : subscription.status,
      }
    : { health: 'unknown', text: 'No subscription data' };

export const hostFacets = (node) => {
  const { host } = node;
  return [
    {
      label: 'Heartbeat',
      health: host.heartbeat || 'unknown',
      text:
        host.heartbeat === 'critical'
          ? 'No heartbeat from the agent'
          : `Agent ${host.agent_version || 'reporting'}`,
    },
    { label: 'saptune', ...saptuneFacet(host.saptune_status) },
    {
      label: 'SLES subscription',
      ...subscriptionFacet(host.sles_subscriptions),
    },
    host.cluster_id
      ? {
          label: 'Cluster node',
          health:
            host.cluster_host_status === 'online' ? 'passing' : 'critical',
          text: host.cluster_host_status || 'Unknown state',
        }
      : { label: 'Cluster node', health: 'unknown', text: 'Not in a cluster' },
    {
      label: 'Overall health',
      health: host.health || 'unknown',
      text: 'Checks, heartbeat and saptune',
    },
  ];
};
