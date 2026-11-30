// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import classNames from 'classnames';

import { ClusterCard, HostCard } from './Cards';
import { Glyph } from './Glyph';
import { TILE_HEIGHT, ROW_Y } from './model';
import { HEALTH_LABELS, hostIssue, nodeLabel } from './labels';

const fit = (text = '', max = 99) =>
  text.length > max ? `${text.slice(0, Math.max(max - 1, 1))}…` : text;

const NO_SPOTLIGHT = new Set();

const room = (width, charWidth) => Math.floor((width - 13) / charWidth);

const ariaLabel = (node, system) => {
  switch (node.kind) {
    case 'host':
      return `Host ${node.host.hostname}`;
    case 'cluster':
      return `Cluster ${node.cluster.name}`;
    case 'tier':
      return nodeLabel(node, system);
    default:
      return `Instance ${nodeLabel(node, system)} on ${node.hostname}`;
  }
};

const instanceSub = (node) => {
  const status = (node.instance.status || '').toUpperCase();
  if (node.health === 'critical')
    return {
      text: `${status}, ${node.kind === 'app' ? node.role : node.role || 'HANA'}`,
      tone: 'bad',
    };
  if (node.health === 'warning')
    return { text: `${status}, ${node.role || 'HANA'}`, tone: 'warn' };
  if (node.kind === 'db') {
    const site = node.instance.system_replication_site;
    return {
      text: [node.role || 'Single node', site].filter(Boolean).join(', '),
      tone: '',
    };
  }
  return { text: node.role, tone: '' };
};

const TONES = {
  warning: 'warn',
  critical: 'bad',
};

function TileNode({ node, system, isRoot, lit }) {
  const label = nodeLabel(node, system);
  const common = {
    'data-key': node.key,
    role: 'button',
    tabIndex: 0,
    'aria-label': ariaLabel(node, system),
  };

  if (node.kind === 'tier') {
    const instances = Object.values(system.nodes).filter(
      ({ kind }) => kind === node.tier
    );
    const running = instances.filter(
      ({ health }) => health === 'passing'
    ).length;
    return (
      <g
        className={classNames('tn-node tn-tier', `tn-h-${node.health}`, {
          'tn-lit': lit,
        })}
        {...common}
      >
        <rect
          className="tn-nb"
          x={node.x}
          y={node.y}
          width={node.w}
          height={node.h}
          rx="4"
        />
        <Glyph health={node.health} x={node.x + 4} y={node.y + 4.5} size={9} />
        <text className="tn-tlab" x={node.x + 16} y={node.y + 11.4}>
          {fit(label, room(node.w, 3.6))}
        </text>
        {node.w > 90 && (
          <text
            className="tn-tsub"
            x={node.x + node.w - 5}
            y={node.y + 11.2}
            textAnchor="end"
          >
            {`${running} of ${instances.length} passing`}
          </text>
        )}
      </g>
    );
  }

  if (node.kind === 'host') {
    const tone = TONES[node.health] || '';
    const host = node.host;
    return (
      <g
        className={classNames('tn-node tn-host', `tn-h-${node.health}`, {
          'tn-root': isRoot,
          'tn-lit': lit,
        })}
        {...common}
      >
        {isRoot && (
          <rect
            className="tn-halo"
            x={node.x - 2.5}
            y={node.y - 2.5}
            width={node.w + 5}
            height={node.h + 5}
            rx="5"
          />
        )}
        <rect
          className="tn-nb"
          x={node.x}
          y={node.y}
          width={node.w}
          height={node.h}
          rx="3"
        />
        <Glyph health={node.health} x={node.x + 3} y={node.y + 4} size={7} />
        <text
          className="tn-nlab"
          x={node.x + 12}
          y={node.y + 10.2}
          style={{ fontSize: '5.8px' }}
        >
          {fit(host.hostname, room(node.w, 3.3))}
        </text>
        <text className="tn-nsub" x={node.x + 12} y={node.y + 18}>
          {fit(
            [host.provider, (host.ip_addresses || [])[0]]
              .filter(Boolean)
              .join(', '),
            room(node.w, 2.1)
          )}
        </text>
        <text
          className={`tn-nsub tn-${tone}`}
          x={node.x + 12}
          y={node.y + 24.6}
        >
          {fit(hostIssue(node), room(node.w, 2.1))}
        </text>
      </g>
    );
  }

  const sub = instanceSub(node);
  return (
    <g
      className={classNames('tn-node tn-inst', `tn-h-${node.health}`, {
        'tn-root': isRoot,
        'tn-lit': lit,
      })}
      {...common}
    >
      {isRoot && (
        <rect
          className="tn-halo"
          x={node.x - 2.5}
          y={node.y - 2.5}
          width={node.w + 5}
          height={node.h + 5}
          rx="5"
        />
      )}
      <rect
        className="tn-nb"
        x={node.x}
        y={node.y}
        width={node.w}
        height={node.h}
        rx="3"
      />
      <Glyph health={node.health} x={node.x + 3} y={node.y + 4} size={7} />
      <text className="tn-nlab" x={node.x + 12} y={node.y + 10.2}>
        {fit(label, room(node.w, 3.6))}
      </text>
      <text
        className={`tn-nsub tn-${sub.tone}`}
        x={node.x + 12}
        y={node.y + 17.4}
      >
        {fit(sub.text, room(node.w, 2.25))}
      </text>
    </g>
  );
}

function ClusterFrame({ node, isRoot, lit }) {
  return (
    <g
      className={classNames('tn-frame', `tn-h-${node.health}`, {
        'tn-root': isRoot,
        'tn-lit': lit,
      })}
      data-key={node.key}
      role="button"
      tabIndex={0}
      aria-label={`Cluster ${node.cluster.name}`}
    >
      {isRoot && (
        <rect
          className="tn-halo"
          x={node.x - 2.5}
          y={node.y - 2.5}
          width={node.w + 5}
          height={node.h + 5}
          rx="7"
        />
      )}
      <rect
        className="tn-fr"
        x={node.x}
        y={node.y}
        width={node.w}
        height={node.h}
        rx="5"
      />
      <Glyph
        health={node.health}
        x={node.x + 3.5}
        y={node.y + node.h - 9.5}
        size={6.4}
      />
      <text className="tn-flab" x={node.x + 12} y={node.y + node.h - 4.6}>
        {fit(node.cluster.name, room(node.w, 2.7))}
      </text>
    </g>
  );
}

function SystemTile({ system, issue, focusNode = null, spotlight = null }) {
  const lights = spotlight || NO_SPOTLIGHT;
  const h = system.health;
  const nodes = Object.values(system.nodes);
  const hostCount = nodes.filter(({ kind }) => kind === 'host').length;
  const subtitle = [
    system.databaseSid && `Database ${system.databaseSid}`,
    `${hostCount} host${hostCount === 1 ? '' : 's'}`,
  ]
    .filter(Boolean)
    .join(', ');
  const roots = new Set(system.roots);
  const dbTier = system.nodes['tier:db'];
  let chipRight = dbTier ? dbTier.x + dbTier.w : 0;
  const sharedChips = [...system.sharedWith]
    .reverse()
    .map((other) => {
      const width = 6 + other.sid.length * 3;
      chipRight -= width;
      const chip = { other, x: chipRight, width };
      chipRight -= 2;
      return chip;
    })
    .reverse();

  return (
    <g
      className="tn-tile"
      data-sys={system.id}
      role="group"
      aria-label={`${system.sid}, ${HEALTH_LABELS[h]}. ${issue.text}`}
    >
      <rect
        className="tn-tile-bg"
        width={system.width}
        height={TILE_HEIGHT}
        rx="10"
      />

      <g>
        <Glyph health={h} x={16} y={16} size={10} />
        <text className="tn-sid1" x="30" y="24.5">
          {system.sid}
        </text>
        <text className="tn-prod1" x="30" y="35">
          {[subtitle, system.tags[0]?.value].filter(Boolean).join(', ')}
        </text>
        <text
          className="tn-hl1"
          x={system.width - 16}
          y="24.5"
          textAnchor="end"
        >
          {HEALTH_LABELS[h]}
        </text>
      </g>

      <line
        className="tn-sep"
        x1="16"
        x2={system.width - 16}
        y1={ROW_Y.sep}
        y2={ROW_Y.sep}
      />

      <g
        className={classNames('tn-body', {
          'tn-spotlit': lights.size > 0,
        })}
      >
        {nodes
          .filter(({ kind }) => kind === 'cluster')
          .map((node) => (
            <ClusterFrame
              key={node.key}
              node={node}
              isRoot={roots.has(node.key)}
              lit={lights.has(node.key)}
            />
          ))}
        {system.edges.map((edge) => (
          <line
            key={edge.key}
            data-edge={edge.key}
            className={classNames('tn-edge', {
              'tn-sr': edge.kind === 'sr',
              [`tn-cause tn-c-${edge.cause}`]: edge.cause,
              'tn-lit':
                (edge.from === 'sys' || lights.has(edge.from)) &&
                lights.has(edge.to),
            })}
            x1={edge.x1}
            y1={edge.y1}
            x2={edge.x2}
            y2={edge.y2}
          />
        ))}
        {nodes
          .filter(({ kind }) => kind !== 'cluster')
          .map((node) => (
            <TileNode
              key={node.key}
              node={node}
              system={system}
              isRoot={roots.has(node.key)}
              lit={lights.has(node.key)}
            />
          ))}
        {dbTier && sharedChips.length > 0 && (
          <g className="">
            <text
              className="tn-shared-label"
              x={chipRight - 1}
              y="54.9"
              textAnchor="end"
            >
              Shared with
            </text>
            {sharedChips.map(({ other, x, width }) => (
              <g
                key={other.id}
                className={classNames('tn-chiplink', {
                  'tn-lit': lights.has('tier:db'),
                })}
                data-goto={other.id}
                role="link"
                tabIndex={0}
                aria-label={`Go to ${other.sid}`}
              >
                <rect x={x} y="50.3" width={width} height="6.6" rx="3.3" />
                <text x={x + width / 2} y="54.9" textAnchor="middle">
                  {other.sid}
                </text>
              </g>
            ))}
          </g>
        )}
      </g>

      <g className="tn-l2layer">
        {nodes
          .filter(({ kind }) => kind === 'host')
          .map((node) => (
            <HostCard
              key={node.key}
              node={node}
              system={system}
              on={focusNode === node.key}
            />
          ))}
        {nodes
          .filter(({ kind }) => kind === 'cluster')
          .map((node) => (
            <ClusterCard
              key={node.key}
              node={node}
              system={system}
              on={focusNode === node.key}
            />
          ))}
      </g>
    </g>
  );
}

export default SystemTile;
