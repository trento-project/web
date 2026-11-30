// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { format } from 'date-fns';
import { getClusterTypeLabel } from '@lib/model/clusters';

import { Glyph } from './Glyph';
import { failCount, nodeLabel } from './labels';

const HOST_CARD = { w: 520, h: 300 };
const CLUSTER_CARD_WIDTH = 640;

const fit = (text, max) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

const day = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : format(date, 'yyyy-MM-dd');
};

export const hostCardBox = (node) => {
  const scale = Math.min(node.w / HOST_CARD.w, node.h / HOST_CARD.h);
  const w = HOST_CARD.w * scale;
  const h = HOST_CARD.h * scale;
  return {
    x: node.x + (node.w - w) / 2,
    y: node.y + (node.h - h) / 2,
    w,
    h,
    scale,
  };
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

export function HostCard({ node, system, on }) {
  const box = hostCardBox(node);
  const runs = Object.values(system.nodes)
    .filter(({ instance }) => instance?.host_id === node.host.id)
    .map((instanceNode) => nodeLabel(instanceNode, system));
  const cluster = Object.values(system.nodes).find(
    ({ kind, hostIDs }) => kind === 'cluster' && hostIDs.includes(node.host.id)
  );
  const address = (node.host.ip_addresses || [])[0];

  return (
    <g
      className={on ? 'tn-l2 tn-on' : 'tn-l2'}
      aria-hidden={!on}
      transform={`translate(${box.x},${box.y}) scale(${box.scale})`}
    >
      <rect
        width={HOST_CARD.w}
        height={HOST_CARD.h}
        rx="14"
        className={`tn-card tn-h-${node.health}`}
      />
      <Glyph health={node.health} x={22} y={22} size={32} />
      <text className="tn-c-title" x="66" y="46">
        {node.host.hostname}
      </text>
      <text className="tn-c-sub" x="66" y="70">
        {fit(
          [node.host.provider, address, node.host.arch]
            .filter(Boolean)
            .join(', '),
          52
        )}
      </text>
      {hostFacets(node).map((facet, index) => {
        const x = 22 + (index % 2) * 250;
        const y = 98 + Math.floor(index / 2) * 54;
        return (
          <g key={facet.label}>
            <Glyph health={facet.health} x={x} y={y} size={22} />
            <text className="tn-c-lab" x={x + 32} y={y + 13}>
              {facet.label}
            </text>
            <text className="tn-c-val" x={x + 32} y={y + 32}>
              {fit(facet.text, 30)}
            </text>
          </g>
        );
      })}
      <line x1="22" x2="498" y1="264" y2="264" className="tn-c-sep" />
      <text className="tn-c-val" x="22" y="286">
        {fit(
          `Runs ${runs.join(', ')} of ${system.sid}${cluster ? `, node of ${cluster.cluster.name}` : ''}`,
          64
        )}
      </text>
    </g>
  );
}

const resourceHealth = (resource) => {
  if (
    resource.role === 'Stopped' ||
    (resource.status && resource.status !== 'Active')
  )
    return 'critical';
  if (resource.fail_count > 0) return 'warning';
  return 'passing';
};

export function ClusterCard({ node, system, on }) {
  const scale = node.w / CLUSTER_CARD_WIDTH;
  const height = node.h / scale;
  const members = node.hostIDs.map((id) => system.nodes[`host:${id}`]);
  const columnGap = 20;
  const columnWidth =
    (CLUSTER_CARD_WIDTH - 44 - columnGap * (members.length - 1)) /
    members.length;
  const resources = node.cluster.details?.resources || [];
  const nowhere = resources.filter(({ node: resourceNode }) => !resourceNode);

  return (
    <g
      className={on ? 'tn-l2 tn-on' : 'tn-l2'}
      aria-hidden={!on}
      transform={`translate(${node.x},${node.y}) scale(${scale})`}
    >
      <rect
        width={CLUSTER_CARD_WIDTH}
        height={height}
        rx="16"
        className={`tn-card tn-h-${node.health}`}
      />
      <Glyph health={node.health} x={22} y={22} size={30} />
      <text className="tn-c-title" x="62" y="44">
        {node.cluster.name}
      </text>
      <text className="tn-c-sub" x="62" y="68">
        {`${getClusterTypeLabel(node.cluster.type)} cluster, ${node.cluster.provider || 'unknown provider'}`}
      </text>
      <text className="tn-c-val" x="22" y="100">
        {`${resources.length} resources on ${members.length} nodes`}
      </text>
      {members.map((member, index) => {
        const x = 22 + index * (columnWidth + columnGap);
        const top = 118;
        const own = resources.filter(
          ({ node: resourceNode }) => resourceNode === member.host.hostname
        );
        return (
          <g key={member.key}>
            <rect
              x={x}
              y={top}
              width={columnWidth}
              height={Math.max(height - top - (nowhere.length ? 48 : 18), 60)}
              rx="10"
              className="tn-c-col"
            />
            <Glyph health={member.health} x={x + 12} y={top + 12} size={20} />
            <text className="tn-c-lab" x={x + 40} y={top + 27}>
              {member.host.hostname}
            </text>
            <text
              className="tn-c-val tn-sm"
              x={x + columnWidth - 12}
              y={top + 27}
              textAnchor="end"
            >
              {member.host.cluster_host_status || ''}
            </text>
            {own.map((resource, row) => {
              const y = top + 48 + row * 40;
              return (
                <g key={`${resource.id}-${resource.node}`}>
                  <Glyph
                    health={resourceHealth(resource)}
                    x={x + 12}
                    y={y}
                    size={16}
                  />
                  <text className="tn-c-res" x={x + 36} y={y + 12}>
                    {fit(resource.id, 30)}
                  </text>
                  <text className="tn-c-val tn-sm" x={x + 36} y={y + 28}>
                    {fit(
                      `${(resource.type || '').split(':').pop()}, ${resource.role}${resource.fail_count > 0 ? `, fail count ${failCount(resource)}` : ''}`,
                      42
                    )}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
      {nowhere.length > 0 && (
        <g>
          <Glyph health="critical" x={22} y={height - 34} size={16} />
          <text className="tn-c-val" x={46} y={height - 21}>
            {fit(
              `Not running on any node: ${nowhere.map(({ id }) => id).join(', ')}`,
              80
            )}
          </text>
        </g>
      )}
    </g>
  );
}
