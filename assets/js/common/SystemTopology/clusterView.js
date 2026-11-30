// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { keyBy, sortBy, sum, uniq } from 'lodash';

import {
  ASCS_ERS,
  getClusterScenarioLabel,
  getClusterSids,
  getClusterTypeLabel,
  isValidClusterType,
} from '@lib/model/clusters';

import { plural } from './labels';
import {
  NEIGHBOUR,
  STATUS_HEALTH,
  instanceRole,
  needsFixing,
  worst,
} from './model';

export const CLUSTER_CARD = {
  w: 132,
  head: 21,
  row: 7.2,
  sep: 3.5,
  resourcesHead: 9,
  resourceRow: 7,
  bottom: 4.5,
};

const LAYOUT = {
  padX: 8,
  padBottom: 8,
  bandLabel: 9,
  bandTop: 13,
  bandGap: 6,
  frameTop: 50,
  frameTopAlone: 8,
  inset: 9,
  header: 22,
  barH: 15,
  barGap: 4,
  toCard: 14,
  frameBelow: 9,
  nowhereRow: 9,
  minFrame: 300,
  gap: { site: 16, replication: 48, node: 36 },
};

const ROLE_RANK = { ASCS: 0, ERS: 1 };
const SITE_RANK = { Primary: 0, Secondary: 1 };
const SYNC_HEALTH = { SOK: 'passing', SFAIL: 'critical' };

const shortType = (type = '') =>
  type.startsWith('stonith:') ? type : type.split(':').pop();

const resourceState = ({ role, status }) =>
  status && status !== 'Active' ? status : role;

const resourceHealth = ({ role, status, fail_count: failCount }) => {
  if (role === 'Stopped' || (status && status !== 'Active')) return 'critical';
  if (failCount > 0) return 'warning';
  return 'passing';
};

const failing = (healths) => {
  const bad = healths.filter(needsFixing);
  return bad.length ? worst(bad) : null;
};

const listRows = (label, values) =>
  values.map((value, index) => ({ label: index === 0 ? label : '', value }));

const ascsErsColumns = (cluster, { hostOf, applicationInstances }) => {
  const sapSystems = cluster.details.sap_systems || [];
  const multi = sapSystems.length > 1;
  const names = uniq(
    sapSystems.flatMap(({ nodes = [] }) => nodes.map(({ name }) => name))
  );

  const barOf = (host, name, sid, role) => {
    const upper = role.toUpperCase();
    const instance =
      host &&
      applicationInstances.find(
        (each) =>
          each.host_id === host.id &&
          each.sid === sid &&
          instanceRole(each.features) === upper
      );
    if (!instance)
      return {
        key: `role:${sid}:${name}:${role}`,
        kind: 'role',
        tier: 'app',
        instance: null,
        sid,
        role: upper,
        label: [multi && sid, upper].filter(Boolean).join(' '),
        detail: '',
        health: null,
      };
    return {
      key: `app:${instance.sap_system_id}:${host.id}:${instance.instance_number}`,
      kind: 'app',
      tier: 'app',
      instance,
      sid,
      role: upper,
      label: [multi && sid, upper, instance.instance_number]
        .filter(Boolean)
        .join(' '),
      detail: (instance.features || '').split('|').join(', '),
      health: STATUS_HEALTH[instance.status] || 'unknown',
    };
  };

  return sortBy(
    names.map((name) => {
      const host = hostOf(name);
      const entries = sapSystems.flatMap(({ sid, nodes = [] }) =>
        nodes
          .filter((node) => node.name === name)
          .map((node) => ({ sid, node }))
      );
      const bars = entries.flatMap(({ sid, node }) =>
        (node.roles || []).map((role) => barOf(host, name, sid, role))
      );
      return {
        name,
        host,
        status: entries[0].node.status,
        virtualIPs: uniq(entries.flatMap(({ node }) => node.virtual_ips || [])),
        filesystems: uniq(
          entries.flatMap(({ node }) => node.filesystems || [])
        ),
        bars,
        site: null,
        rank: Math.min(2, ...bars.map(({ role }) => ROLE_RANK[role] ?? 2)),
      };
    }),
    ['rank', 'name']
  );
};

const hanaColumns = (cluster, { hostOf, databaseInstances }) => {
  const { details } = cluster;
  const sids = getClusterSids(cluster);
  const sites = keyBy(details.sites || [], 'name');

  return sortBy(
    (details.nodes || []).map((node) => {
      const host = hostOf(node.name);
      const onHost = host
        ? databaseInstances.filter(({ host_id: id }) => id === host.id)
        : [];
      const instance =
        onHost.find(({ sid }) => sids.includes(sid)) || onHost[0] || null;
      const siteRole = node.site
        ? sites[node.site]?.state ||
          instance?.system_replication ||
          node.hana_status ||
          ''
        : '';
      let label = 'No site';
      if (node.site) label = `Site ${node.site}`;
      else if (node.is_majority_maker) label = 'Majority maker';

      const common = {
        tier: 'db',
        instance,
        sid: instance?.sid || null,
        role: siteRole || null,
        label,
        detail: siteRole,
      };
      const bar = instance
        ? {
            ...common,
            key: `db:${instance.database_id}:${host.id}:${instance.instance_number}`,
            kind: 'db',
            health: STATUS_HEALTH[instance.status] || 'unknown',
          }
        : { ...common, key: `role:${node.name}`, kind: 'role', health: null };

      return {
        name: node.name,
        host,
        status: node.status,
        virtualIPs: node.virtual_ip ? [node.virtual_ip] : [],
        filesystems: [],
        bars: [bar],
        site: node.site || null,
        rank: node.site ? (SITE_RANK[siteRole] ?? 1) : 3,
      };
    }),
    ['rank', 'site', 'name']
  );
};

const cardOf = (column, resources, allOffline) => {
  const { name, host, virtualIPs, filesystems } = column;
  const addresses = (host?.ip_addresses || []).filter(
    (address) => !virtualIPs.includes(address)
  );
  return {
    key: host ? `host:${host.id}` : `node:${name}`,
    kind: host ? 'host' : 'node',
    host: host || null,
    name,
    status: allOffline ? 'Offline' : column.status || 'Unknown',
    rows: [
      ...(addresses.length
        ? [{ label: 'IP', value: addresses.join(', ') }]
        : []),
      ...listRows('Virtual IP', virtualIPs),
      ...listRows('Filesystem', filesystems),
    ],
    resources: resources
      .filter(({ node }) => node === name)
      .map((resource) => ({
        id: resource.id,
        label: shortType(resource.type) || resource.id,
        state: resourceState(resource),
        health: resourceHealth(resource),
      })),
    health: host ? host.health || 'unknown' : 'unknown',
  };
};

const cardHeight = ({ rows, resources }) =>
  CLUSTER_CARD.head +
  rows.length * CLUSTER_CARD.row +
  CLUSTER_CARD.sep +
  CLUSTER_CARD.resourcesHead +
  Math.max(resources.length, 1) * CLUSTER_CARD.resourceRow +
  CLUSTER_CARD.bottom;

const sapSystemBoxes = (cluster, topologies, hostIDs) =>
  (cluster.details.sap_systems || []).map(({ sid }) => {
    const candidates = topologies.systems.filter(
      (system) => system.sid === sid
    );
    const system =
      candidates.find((candidate) =>
        Object.values(candidate.nodes).some(
          ({ kind, instance }) =>
            kind === 'app' && hostIDs.has(instance.host_id)
        )
      ) || candidates[0];
    if (!system)
      return {
        id: `sid:${sid}`,
        sid,
        health: 'unknown',
        sub: 'Not registered',
        to: null,
      };
    const instances = Object.values(system.nodes).filter(
      ({ kind }) => kind === 'app'
    ).length;
    return {
      id: system.id,
      sid,
      health: system.health,
      instances,
      sub: [
        plural(instances, 'instance'),
        system.databaseSid && `database ${system.databaseSid}`,
      ]
        .filter(Boolean)
        .join(', '),
      to: `/sap_systems/${system.id}`,
    };
  });

const databaseBoxes = (cluster, bars, lists) => {
  const hostsByID = keyBy(lists.hosts, 'id');
  const clustersByID = keyBy(lists.clusters, 'id');
  const databaseIDs = uniq(
    bars.map(({ instance }) => instance?.database_id).filter(Boolean)
  );
  const boxes = databaseIDs.map((id) => {
    const instances = lists.databaseInstances.filter(
      ({ database_id: databaseID }) => databaseID === id
    );
    const hosts = instances
      .map(({ host_id: hostID }) => hostsByID[hostID])
      .filter(Boolean);
    return {
      id,
      sid: instances[0].sid,
      health: worst(
        instances.map(({ status }) => STATUS_HEALTH[status] || 'unknown'),
        hosts.map(({ health }) => health || 'unknown'),
        uniq(hosts.map(({ cluster_id: clusterID }) => clusterID))
          .filter(Boolean)
          .map((clusterID) => clustersByID[clusterID]?.health)
      ),
      instances: instances.length,
      sub: plural(instances.length, 'instance'),
      to: `/databases/${id}`,
    };
  });
  return boxes.length
    ? boxes
    : getClusterSids(cluster).map((sid) => ({
        id: `sid:${sid}`,
        sid,
        health: 'unknown',
        sub: 'Not registered',
        to: null,
      }));
};

const bandOf = (boxes, nodes, rootKey, isAscsErs) => {
  const frame = nodes[rootKey];
  const bars = Object.values(nodes).filter(({ hostKey }) => hostKey);
  const title = `${isAscsErs ? 'SAP system' : 'Database'}${boxes.length > 1 ? 's' : ''}`;
  const bandWidth =
    boxes.length * NEIGHBOUR.w + (boxes.length - 1) * LAYOUT.bandGap;
  const x0 = frame.x + frame.w / 2 - bandWidth / 2;
  const placed = boxes.map((box, index) => {
    const pieces = isAscsErs ? bars.filter(({ sid }) => sid === box.sid) : bars;
    return {
      ...box,
      x: x0 + index * (NEIGHBOUR.w + LAYOUT.bandGap),
      y: LAYOUT.bandTop,
      w: NEIGHBOUR.w,
      h: NEIGHBOUR.h,
      cause: failing([
        frame.health,
        ...pieces.map(({ health }) => health),
        ...pieces.map(({ hostKey }) => nodes[hostKey].health),
      ]),
    };
  });
  const allCause = failing(placed.map(({ cause }) => cause));
  const busY = (LAYOUT.bandTop + NEIGHBOUR.h + frame.y) / 2;
  const dropX = frame.x + frame.w / 2;
  const centres = placed.map(({ x, w }) => x + w / 2);
  const left = Math.min(...centres, dropX);
  const right = Math.max(...centres, dropX);

  return {
    label: `${title} this cluster protects`,
    title,
    x: dropX,
    y: LAYOUT.bandLabel,
    boxes: placed,
    wires: [
      ...placed.map(({ id, x, y, w, h, cause }) => ({
        key: `nbr:${id}`,
        x1: x + w / 2,
        y1: y + h,
        x2: x + w / 2,
        y2: busY,
        cause,
      })),
      ...(right - left > 0.5
        ? [
            {
              key: 'bus',
              x1: left,
              y1: busY,
              x2: right,
              y2: busY,
              cause: allCause,
            },
          ]
        : []),
      {
        key: 'drop',
        x1: dropX,
        y1: busY,
        x2: dropX,
        y2: frame.y,
        cause: allCause,
      },
    ],
  };
};

export const buildClusterView = (cluster, topologies) => {
  if (!cluster?.details || !isValidClusterType(cluster.type)) return null;

  const { details, type } = cluster;
  const { lists } = topologies;
  const isAscsErs = type === ASCS_ERS;
  const resources = details.resources || [];
  const clusterHosts = lists.hosts.filter(
    ({ cluster_id: id }) => id === cluster.id
  );
  const hostsByName = keyBy(clusterHosts, 'hostname');
  const hostOf = (name) => hostsByName[name] || null;
  const allOffline =
    clusterHosts.length > 0 &&
    clusterHosts.every(
      ({ cluster_host_status: status }) => status === 'offline'
    );

  const columns = isAscsErs
    ? ascsErsColumns(cluster, { ...lists, hostOf })
    : hanaColumns(cluster, { ...lists, hostOf });
  const hasReplication = Boolean(
    details.system_replication_mode ||
    details.system_replication_operation_mode ||
    details.secondary_sync_state
  );
  const replicationAt =
    isAscsErs || !hasReplication
      ? -1
      : columns.findIndex(
          (column, index) =>
            index > 0 && column.rank === 1 && columns[index - 1].rank === 0
        );
  const gaps = columns.map((column, index) => {
    if (index === 0) return 0;
    if (index === replicationAt) return LAYOUT.gap.replication;
    if (column.site && column.site === columns[index - 1].site)
      return LAYOUT.gap.site;
    return LAYOUT.gap.node;
  });

  const bars = columns.flatMap((column) => column.bars);
  const hostIDs = new Set(clusterHosts.map(({ id }) => id));
  const boxes = isAscsErs
    ? sapSystemBoxes(cluster, topologies, hostIDs)
    : databaseBoxes(cluster, bars, lists);

  const columnsWidth = columns.length * CLUSTER_CARD.w + sum(gaps);
  const frameW = Math.max(columnsWidth + 2 * LAYOUT.inset, LAYOUT.minFrame);
  const bandWidth = boxes.length
    ? boxes.length * NEIGHBOUR.w + (boxes.length - 1) * LAYOUT.bandGap
    : 0;
  const width = Math.max(frameW, bandWidth) + 2 * LAYOUT.padX;
  const frameX = (width - frameW) / 2;
  const frameY = boxes.length ? LAYOUT.frameTop : LAYOUT.frameTopAlone;
  const left = frameX + (frameW - columnsWidth) / 2;
  const barStep = LAYOUT.barH + LAYOUT.barGap;
  const barCount = Math.max(1, ...columns.map((column) => column.bars.length));
  const cardY =
    frameY + LAYOUT.header + barCount * barStep - LAYOUT.barGap + LAYOUT.toCard;

  const cards = columns.map((column) => cardOf(column, resources, allOffline));
  const cardH = cards.length ? Math.max(...cards.map(cardHeight)) : 0;
  const nowhere = uniq(
    resources
      .filter(({ node }) => !node)
      .map((resource) => shortType(resource.type) || resource.id)
  );
  const frameBottom =
    cardY +
    cardH +
    LAYOUT.frameBelow +
    (nowhere.length ? LAYOUT.nowhereRow : 0);

  const nodes = {};
  const edges = [];
  const barNodes = columns.map((column, index) => {
    const x = left + index * CLUSTER_CARD.w + sum(gaps.slice(0, index + 1));
    const cx = x + CLUSTER_CARD.w / 2;
    const card = {
      ...cards[index],
      x,
      y: cardY,
      w: CLUSTER_CARD.w,
      h: cardH,
      cx,
    };
    nodes[card.key] = card;
    return column.bars.map((bar, row) => {
      const node = {
        ...bar,
        hostKey: card.key,
        hostname: column.name,
        x,
        y: frameY + LAYOUT.header + row * barStep,
        w: CLUSTER_CARD.w,
        h: LAYOUT.barH,
        cx,
      };
      nodes[node.key] = node;
      edges.push({
        from: node.key,
        to: card.key,
        x1: cx,
        y1: node.y + node.h,
        x2: cx,
        y2: cardY,
        cause: failing([node.health, card.health]),
      });
      return node;
    });
  });

  if (replicationAt > 0) {
    const [from] = barNodes[replicationAt - 1];
    const [to] = barNodes[replicationAt];
    const y = from.y + from.h / 2;
    edges.push({
      from: from.key,
      to: to.key,
      kind: 'sr',
      x1: from.x + from.w,
      y1: y,
      x2: to.x,
      y2: y,
      above: [
        details.system_replication_mode,
        details.system_replication_operation_mode,
      ]
        .filter(Boolean)
        .join(', '),
      below: details.secondary_sync_state || '',
      health: SYNC_HEALTH[details.secondary_sync_state] || 'unknown',
      cause: null,
    });
  }
  edges.forEach((edge) => {
    edge.key = `${edge.from}>${edge.to}`;
  });

  const rootKey = `cluster:${cluster.id}`;
  nodes[rootKey] = {
    key: rootKey,
    kind: 'cluster',
    cluster,
    hostIDs: cards.filter(({ host }) => host).map(({ host }) => host.id),
    x: frameX,
    y: frameY,
    w: frameW,
    h: frameBottom - frameY,
    health: cluster.health || 'unknown',
  };

  const band = boxes.length ? bandOf(boxes, nodes, rootKey, isAscsErs) : null;

  return {
    mode: 'cluster',
    id: cluster.id,
    sid: cluster.name,
    cluster,
    rootKey,
    typeLabel: isAscsErs
      ? getClusterTypeLabel(type)
      : [
          getClusterTypeLabel(type),
          getClusterScenarioLabel(details.hana_scenario),
        ]
          .filter(Boolean)
          .join(' '),
    provider: cluster.provider || null,
    nodeCount: columns.length,
    resourceCount: resources.length,
    sapSystem: null,
    tags: [],
    sharedWith: [],
    databaseID: null,
    databaseSid: null,
    width,
    height: frameBottom + LAYOUT.padBottom,
    nodes,
    edges,
    band,
    nowhere,
    roots: Object.values(nodes)
      .filter(({ health }) => needsFixing(health))
      .map(({ key }) => key),
    problemKeys: topologies.problems
      .filter(({ key }) => nodes[key])
      .map(({ key }) => key),
    pieces: {},
    health: cluster.health || 'unknown',
  };
};
