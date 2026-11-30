// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import classNames from 'classnames';

import { ClusterCard, HostCard } from './Cards';
import { Glyph } from './Glyph';
import { ROW_Y } from './model';
import {
  HEALTH_LABELS,
  hostIssue,
  neighbourSub,
  nodeLabel,
  plural,
} from './labels';

export const fit = (text = '', max = 99) =>
  text.length > max ? `${text.slice(0, Math.max(max - 1, 1))}…` : text;

const NO_SPOTLIGHT = new Set();

export const room = (width, charWidth) => Math.floor((width - 13) / charWidth);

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

const subtitleOf = (system, nodes) => {
  const count = (wanted) => nodes.filter(({ kind }) => kind === wanted).length;
  if (system.mode === 'database')
    return `HANA database, ${plural(count('db'), 'instance')}`;
  return [
    system.databaseSid && `Database ${system.databaseSid}`,
    plural(count('host'), 'host'),
  ]
    .filter(Boolean)
    .join(', ');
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

export function NeighbourBand({ band, lit }) {
  return (
    <g>
      <text className="tn-band-label" x={band.x} y={band.y} textAnchor="middle">
        {band.label}
      </text>
      {band.wires.map((wire) => (
        <line
          key={wire.key}
          className={classNames('tn-nbr-wire', {
            [`tn-cause tn-c-${wire.cause}`]: wire.cause,
            'tn-lit': lit,
          })}
          x1={wire.x1}
          y1={wire.y1}
          x2={wire.x2}
          y2={wire.y2}
        />
      ))}
      {band.boxes.map((box) => (
        <g
          key={box.id}
          className={classNames('tn-nbr', `tn-h-${box.health}`, {
            'tn-nbr-static': !box.to,
            'tn-lit': lit,
          })}
          {...(box.to
            ? {
                'data-goto': box.to,
                role: 'link',
                tabIndex: 0,
                'aria-label': `Go to ${box.sid}`,
              }
            : {})}
        >
          <rect
            className="tn-nb"
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
            rx="3"
          />
          <Glyph health={box.health} x={box.x + 3} y={box.y + 4} size={7} />
          <text className="tn-nlab" x={box.x + 12} y={box.y + 10.2}>
            {fit(box.sid, room(box.w, 3.6))}
          </text>
          <text className="tn-nsub" x={box.x + 4} y={box.y + 17.4}>
            {fit(box.sub ?? neighbourSub(box), Math.floor((box.w - 8) / 2.1))}
          </text>
        </g>
      ))}
    </g>
  );
}

function SystemTile({ system, issue, focusNode = null, spotlight = null }) {
  const lights = spotlight || NO_SPOTLIGHT;
  const h = system.health;
  const nodes = Object.values(system.nodes);
  const subtitle = subtitleOf(system, nodes);
  const roots = new Set(system.roots);
  const dbLit = lights.has('tier:db');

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
        height={system.height}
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
        {system.band && <NeighbourBand band={system.band} lit={dbLit} />}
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
