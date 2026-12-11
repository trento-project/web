// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import classNames from 'classnames';

import { providerData } from '@common/ProviderLabel/ProviderLabel';

import { CLUSTER_CARD } from './clusterView';
import { Glyph } from './Glyph';
import { NeighbourBand, fit } from './SystemTile';
import { HEALTH_LABELS, nodeLabel, plural } from './labels';

const NO_SPOTLIGHT = new Set();
const TONES = { warning: 'warn', critical: 'bad' };
const SMALL_CHAR = 2.7;
const LABEL_CHAR = 3.7;
const VALUE_X = 34;

const clusterSummary = ({ provider, nodeCount, resourceCount }) =>
  [
    providerData[provider]?.label,
    plural(nodeCount, 'node'),
    plural(resourceCount, 'resource'),
  ]
    .filter(Boolean)
    .join(', ');

const chars = (width, charWidth) => Math.max(Math.floor(width / charWidth), 1);

function ClusterFrame({ view }) {
  const frame = view.nodes[view.rootKey];
  const { x, y, w, h } = frame;
  return (
    <g className={classNames('tn-cframe', `tn-h-${frame.health}`)}>
      <rect className="tn-fr" x={x} y={y} width={w} height={h} rx="6" />
      <Glyph health={view.health} x={x + 8} y={y + 7.2} size={9} />
      <text x={x + 21} y={y + 14.2}>
        <tspan className="tn-cf-name">{fit(view.sid, 30)}</tspan>
        <tspan className="tn-cf-type" dx="4">
          {view.typeLabel}
        </tspan>
      </text>
      <text className="tn-cf-sum" x={x + w - 9} y={y + 14.2} textAnchor="end">
        {clusterSummary(view)}
      </text>
      {view.nowhere.length > 0 && (
        <text className="tn-cf-sum" x={x + 9} y={y + h - 6}>
          {fit(
            `Stopped resources: ${view.nowhere.join(', ')}`,
            chars(w - 18, SMALL_CHAR)
          )}
        </text>
      )}
    </g>
  );
}

function RoleBar({ node, lit }) {
  const interactive = node.kind !== 'role';
  const labelX = node.health ? node.x + 14 : node.x + 5;
  return (
    <g
      className={classNames('tn-node tn-tier tn-bar', {
        [`tn-h-${node.health}`]: node.health,
        'tn-lit': lit,
      })}
      {...(interactive
        ? {
            'data-key': node.key,
            role: 'button',
            tabIndex: 0,
            'aria-label': `Instance ${nodeLabel(node)} on ${node.hostname}`,
          }
        : {})}
    >
      <rect
        className="tn-nb"
        x={node.x}
        y={node.y}
        width={node.w}
        height={node.h}
        rx="3"
      />
      {node.health && (
        <Glyph health={node.health} x={node.x + 4} y={node.y + 4} size={7} />
      )}
      <text className="tn-blab" x={labelX} y={node.y + 9.9}>
        {fit(node.label, 18)}
      </text>
      {node.detail && (
        <text
          className="tn-bsub"
          x={node.x + node.w - 5}
          y={node.y + 9.7}
          textAnchor="end"
        >
          {fit(
            node.detail,
            chars(
              node.w - (labelX - node.x) - 10 - node.label.length * 3.6,
              2.5
            )
          )}
        </text>
      )}
    </g>
  );
}

function StatusPill({ node }) {
  const tone = node.status === 'Online' ? '' : 'tn-bad';
  const width = node.status.length * 2.5 + 6;
  const x = node.x + node.w - 5 - width;
  return (
    <>
      <rect
        className={classNames('tn-pill', tone)}
        x={x}
        y={node.y + 5}
        width={width}
        height={8.2}
        rx="1.8"
      />
      <text
        className={classNames('tn-pill-t', tone)}
        x={x + width / 2}
        y={node.y + 10.6}
        textAnchor="middle"
      >
        {node.status}
      </text>
    </>
  );
}

function NodeCard({ node, lit }) {
  const interactive = node.kind === 'host';
  const { x, y, w } = node;
  const rowsTop = y + CLUSTER_CARD.head;
  const resourcesTop =
    rowsTop +
    node.rows.length * CLUSTER_CARD.row +
    CLUSTER_CARD.sep +
    CLUSTER_CARD.resourcesHead;
  const nameRoom = chars(w - 26 - (node.status.length * 2.5 + 6), LABEL_CHAR);
  const name = (
    <text className="tn-nlab tn-cname" x={x + 15} y={y + 11.4}>
      {fit(node.name, nameRoom)}
    </text>
  );

  return (
    <>
      <g
        className={classNames('tn-node tn-ccard', `tn-h-${node.health}`, {
          'tn-lit': lit,
        })}
        {...(interactive
          ? {
              'data-key': node.key,
              role: 'button',
              tabIndex: 0,
              'aria-label': `Host ${node.name}`,
            }
          : {})}
      >
        <rect
          className="tn-nb"
          x={x}
          y={y}
          width={w}
          height={node.h}
          rx="3.5"
        />
        <Glyph health={node.health} x={x + 5} y={y + 5.4} size={7.4} />
        {!interactive && name}
        <StatusPill node={node} />
        {node.rows.map(({ label, value }, index) => (
          <g key={`${label}-${value}`}>
            {label && (
              <text
                className="tn-crow-l"
                x={x + 6}
                y={rowsTop + index * CLUSTER_CARD.row + 4.4}
              >
                {label}
              </text>
            )}
            <text
              className="tn-crow-v"
              x={x + VALUE_X}
              y={rowsTop + index * CLUSTER_CARD.row + 4.4}
            >
              {fit(value, chars(w - VALUE_X - 5, SMALL_CHAR))}
            </text>
          </g>
        ))}
        <line
          className="tn-csep"
          x1={x + 6}
          x2={x + w - 6}
          y1={resourcesTop - CLUSTER_CARD.resourcesHead - 1}
          y2={resourcesTop - CLUSTER_CARD.resourcesHead - 1}
        />
        <text className="tn-cres-h" x={x + 6} y={resourcesTop - 2.4}>
          Resources
        </text>
        {node.resources.length === 0 && (
          <text className="tn-cres-s" x={x + 6} y={resourcesTop + 4.2}>
            None
          </text>
        )}
        {node.resources.map((resource, index) => {
          const baseline =
            resourcesTop + index * CLUSTER_CARD.resourceRow + 4.2;
          return (
            <g key={`${resource.id}-${resource.state}`}>
              <text className="tn-cres" x={x + 6} y={baseline}>
                {fit(
                  resource.label,
                  chars(w - 18 - resource.state.length * SMALL_CHAR, 2.6)
                )}
              </text>
              <text
                className={classNames(
                  'tn-cres-s',
                  TONES[resource.health] && `tn-${TONES[resource.health]}`
                )}
                x={x + w - 6}
                y={baseline}
                textAnchor="end"
              >
                {resource.state}
              </text>
            </g>
          );
        })}
      </g>
      {interactive && (
        <g
          className={classNames('tn-goto', { 'tn-lit': lit })}
          data-goto={`/hosts/${node.host.id}`}
          data-for={node.key}
          role="link"
          tabIndex={0}
          aria-label={`Go to ${node.name}`}
        >
          {name}
        </g>
      )}
    </>
  );
}

function Replication({ edge, lit }) {
  const direction = edge.x2 >= edge.x1 ? 1 : -1;
  const y = edge.y1;
  const middle = (edge.x1 + edge.x2) / 2;
  const base = edge.x2 - 4.5 * direction;
  return (
    <g
      data-edge={edge.key}
      className={classNames('tn-edge tn-sr', `tn-sr-${edge.health}`, {
        'tn-lit': lit,
      })}
    >
      <line x1={edge.x1 + 2 * direction} y1={y} x2={base} y2={y} />
      <polygon
        points={`${edge.x2},${y} ${base},${y - 2.4} ${base},${y + 2.4}`}
      />
      {edge.above && (
        <text className="tn-sr-lab" x={middle} y={y - 2.8} textAnchor="middle">
          {edge.above}
        </text>
      )}
      {edge.below && (
        <text className="tn-sr-sub" x={middle} y={y + 6.6} textAnchor="middle">
          {edge.below}
        </text>
      )}
    </g>
  );
}

function ClusterTile({ system: view, issue, spotlight = null }) {
  const lights = spotlight || NO_SPOTLIGHT;
  const nodes = Object.values(view.nodes);
  const ofKinds = (...kinds) =>
    nodes.filter(({ kind }) => kinds.includes(kind));

  return (
    <g
      className="tn-tile"
      data-sys={view.id}
      role="group"
      aria-label={`${view.sid}, ${HEALTH_LABELS[view.health]}. ${issue.text}`}
    >
      <rect
        className="tn-tile-bg"
        width={view.width}
        height={view.height}
        rx="10"
      />
      <g
        className={classNames('tn-body', {
          'tn-spotlit': lights.size > 0,
        })}
      >
        <ClusterFrame view={view} />
        {view.edges.map((edge) => {
          const lit = lights.has(edge.from) && lights.has(edge.to);
          if (edge.kind === 'sr')
            return <Replication key={edge.key} edge={edge} lit={lit} />;
          return (
            <line
              key={edge.key}
              data-edge={edge.key}
              className={classNames('tn-edge', {
                [`tn-cause tn-c-${edge.cause}`]: edge.cause,
                'tn-lit': lit,
              })}
              x1={edge.x1}
              y1={edge.y1}
              x2={edge.x2}
              y2={edge.y2}
            />
          );
        })}
        {ofKinds('app', 'db', 'role').map((node) => (
          <RoleBar key={node.key} node={node} lit={lights.has(node.key)} />
        ))}
        {ofKinds('host', 'node').map((node) => (
          <NodeCard key={node.key} node={node} lit={lights.has(node.key)} />
        ))}
        {view.band && <NeighbourBand band={view.band} lit={false} />}
      </g>
    </g>
  );
}

export default ClusterTile;
