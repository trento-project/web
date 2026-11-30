// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { groupBy, keyBy, sortBy, uniq } from 'lodash';

export const RANK = {
  passing: 0,
  unknown: 1,
  warning: 2,
  critical: 3,
};

export const worst = (...healths) =>
  healths
    .flat()
    .filter(Boolean)
    .reduce(
      (acc, health) => (RANK[health] > RANK[acc] ? health : acc),
      'passing'
    );

export const needsFixing = (health) =>
  health === 'critical' || health === 'warning';

const STATUS_HEALTH = {
  green: 'passing',
  yellow: 'warning',
  red: 'critical',
  gray: 'unknown',
};

export const TILE_HEIGHT = 196;
export const TILE_MIN_WIDTH = 400;
export const ROW_Y = {
  sep: 48,
  tier: 58,
  tierH: 18,
  inst: 96,
  instH: 22,
  host: 138,
  hostH: 30,
};

const PAD_X = 16;
const TIER_GAP = 20;
const COLUMN = 62;

export const instanceRole = (features = '') => {
  const list = features.split('|');
  if (list.includes('MESSAGESERVER')) return 'ASCS';
  if (list.includes('ENQREP')) return 'ERS';
  if (list.includes('J2EE')) return 'Java';
  if (list.includes('ABAP')) return 'App server';
  return 'Instance';
};

const ROLE_RANK = { ASCS: 0, ERS: 1, 'App server': 2, Java: 2 };
const roleRank = (role) => ROLE_RANK[role] ?? 3;
const dbRoleRank = ({ system_replication: sr }) => (sr === 'Secondary' ? 1 : 0);

const columnGroups = (
  instances,
  rankOf,
  otherTierHosts,
  findHost,
  sharedLast
) =>
  sortBy(
    Object.entries(groupBy(instances, 'host_id')).map(([hostID, list]) => ({
      hostID,
      instances: sortBy(list, rankOf),
      shared: otherTierHosts.has(hostID),
      cluster: findHost(hostID)?.cluster_id || '',
      rank: Math.min(...list.map(rankOf)),
    })),
    [
      ({ shared }) => (shared === sharedLast ? 1 : 0),
      ({ cluster }) => (cluster ? 0 : 1),
      ({ cluster }) => cluster,
      ({ rank }) => rank,
    ]
  ).flatMap(({ instances: list }) => list);

const indexLists = ({
  applicationInstances,
  databaseInstances,
  hosts,
  clusters,
}) => ({
  applicationInstancesBySystem: groupBy(applicationInstances, 'sap_system_id'),
  databaseInstancesByDatabase: groupBy(databaseInstances, 'database_id'),
  hostsByID: keyBy(hosts, 'id'),
  clustersByID: keyBy(clusters, 'id'),
});

export const buildSystem = (
  sapSystem,
  context,
  indexes = indexLists(context)
) => {
  const {
    applicationInstancesBySystem,
    databaseInstancesByDatabase,
    hostsByID,
    clustersByID,
  } = indexes;
  const findHost = (hostID) => hostsByID[hostID];

  const appInstances = applicationInstancesBySystem[sapSystem.id] || [];
  const dbInstances = sapSystem.database_id
    ? databaseInstancesByDatabase[sapSystem.database_id] || []
    : [];
  const appHosts = new Set(appInstances.map(({ host_id: id }) => id));
  const dbHosts = new Set(dbInstances.map(({ host_id: id }) => id));

  const columns = [
    ...columnGroups(
      appInstances,
      ({ features }) => roleRank(instanceRole(features)),
      dbHosts,
      findHost,
      true
    ).map((instance) => ({ tier: 'app', instance })),
    ...columnGroups(dbInstances, dbRoleRank, appHosts, findHost, false).map(
      (instance) => ({ tier: 'db', instance })
    ),
  ];

  const count = Math.max(columns.length, 1);
  const width = Math.max(TILE_MIN_WIDTH, 2 * PAD_X + TIER_GAP + count * COLUMN);
  const columnWidth = (width - 2 * PAD_X - TIER_GAP) / count;
  const w = Math.min(columnWidth - 6, 64);
  columns.forEach((column, index) => {
    column.cx =
      PAD_X +
      columnWidth * index +
      columnWidth / 2 +
      (column.tier === 'db' ? TIER_GAP : 0);
  });

  const nodes = {};
  const edges = [];
  const Y = ROW_Y;

  ['app', 'db'].forEach((tier) => {
    const tierColumns = columns.filter((column) => column.tier === tier);
    if (tierColumns.length === 0) return;
    const x0 = tierColumns[0].cx - w / 2;
    const x1 = tierColumns[tierColumns.length - 1].cx + w / 2;
    nodes[`tier:${tier}`] = {
      key: `tier:${tier}`,
      kind: 'tier',
      tier,
      x: x0,
      y: Y.tier,
      w: x1 - x0,
      h: Y.tierH,
    };
    edges.push({
      from: 'sys',
      to: `tier:${tier}`,
      x1: (x0 + x1) / 2,
      y1: Y.sep,
      x2: (x0 + x1) / 2,
      y2: Y.tier,
    });
  });

  columns.forEach(({ tier, instance, cx }) => {
    const host = findHost(instance.host_id);
    const ownerID =
      tier === 'app' ? instance.sap_system_id : instance.database_id;
    const key = `${tier}:${ownerID}:${instance.host_id}:${instance.instance_number}`;
    nodes[key] = {
      key,
      kind: tier,
      tier,
      instance,
      hostname: host?.hostname,
      role:
        tier === 'app'
          ? instanceRole(instance.features)
          : instance.system_replication || null,
      x: cx - w / 2,
      y: Y.inst,
      w,
      h: Y.instH,
      cx,
      health: STATUS_HEALTH[instance.status] || 'unknown',
    };
    edges.push({
      from: `tier:${tier}`,
      to: key,
      x1: cx,
      y1: Y.tier + Y.tierH,
      x2: cx,
      y2: Y.inst,
    });
    if (host) {
      edges.push({
        from: key,
        to: `host:${host.id}`,
        x1: cx,
        y1: Y.inst + Y.instH,
        x2: cx,
        y2: Y.host,
      });
    }
  });

  const dbColumns = columns.filter(({ tier }) => tier === 'db');
  if (dbColumns.length >= 2 && dbColumns[0].instance.system_replication) {
    const [primary, secondary] = dbColumns.map(
      ({ instance }) =>
        nodes[
          `db:${instance.database_id}:${instance.host_id}:${instance.instance_number}`
        ]
    );
    edges.push({
      from: primary.key,
      to: secondary.key,
      kind: 'sr',
      x1: primary.x + primary.w,
      y1: Y.inst + Y.instH / 2,
      x2: secondary.x,
      y2: Y.inst + Y.instH / 2,
    });
  }

  const hostColumns = groupBy(columns, ({ instance }) => instance.host_id);
  Object.entries(hostColumns).forEach(([hostID, list]) => {
    const host = findHost(hostID);
    if (!host) return;
    const x0 = Math.min(...list.map(({ cx }) => cx)) - w / 2;
    const x1 = Math.max(...list.map(({ cx }) => cx)) + w / 2;
    nodes[`host:${hostID}`] = {
      key: `host:${hostID}`,
      kind: 'host',
      host,
      x: x0,
      y: Y.host,
      w: x1 - x0,
      h: Y.hostH,
      health: host.health || 'unknown',
    };
  });

  const tileHosts = Object.values(nodes).filter(({ kind }) => kind === 'host');
  uniq(tileHosts.map(({ host }) => host.cluster_id).filter(Boolean)).forEach(
    (clusterID) => {
      const cluster = clustersByID[clusterID];
      if (!cluster) return;
      const members = tileHosts.filter(
        ({ host }) => host.cluster_id === clusterID
      );
      const x0 = Math.min(...members.map(({ x }) => x)) - 6;
      const x1 = Math.max(...members.map(({ x, w: hw }) => x + hw)) + 6;
      nodes[`cluster:${clusterID}`] = {
        key: `cluster:${clusterID}`,
        kind: 'cluster',
        cluster,
        hostIDs: members.map(({ host }) => host.id),
        tiers: uniq(
          columns
            .filter(({ instance }) =>
              members.some(({ host }) => host.id === instance.host_id)
            )
            .map(({ tier }) => tier)
        ),
        x: x0,
        y: Y.inst - 7,
        w: x1 - x0,
        h: Y.host + Y.hostH + 15 - (Y.inst - 7),
        health: cluster.health || 'unknown',
      };
    }
  );

  ['app', 'db'].forEach((tier) => {
    const node = nodes[`tier:${tier}`];
    if (!node) return;
    node.health = worst(
      Object.values(nodes)
        .filter(({ kind }) => kind === tier)
        .map(({ health }) => health)
    );
  });

  const severity = {};
  const mark = (edgeKey, health) => {
    severity[edgeKey] = worst(severity[edgeKey], health);
  };
  Object.values(nodes)
    .filter(
      ({ kind, health }) =>
        kind !== 'tier' && kind !== 'cluster' && needsFixing(health)
    )
    .forEach((node) => {
      const instances =
        node.kind === 'host'
          ? Object.values(nodes).filter(
              ({ instance }) => instance?.host_id === node.host.id
            )
          : [node];
      instances.forEach((instanceNode) => {
        if (node.kind === 'host')
          mark(`${instanceNode.key}>${node.key}`, node.health);
        mark(`tier:${instanceNode.tier}>${instanceNode.key}`, node.health);
        mark(`sys>tier:${instanceNode.tier}`, node.health);
      });
    });

  edges.forEach((edge) => {
    edge.key = `${edge.from}>${edge.to}`;
    edge.cause = severity[edge.key] || null;
  });

  const clusterHealth = (tier) => {
    const tierClusters = Object.values(nodes).filter(
      ({ kind, tiers }) => kind === 'cluster' && tiers.includes(tier)
    );
    return tierClusters.length
      ? worst(tierClusters.map(({ health }) => health))
      : null;
  };

  const health = worst(
    Object.values(nodes).map(({ health: nodeHealth }) => nodeHealth)
  );

  return {
    id: sapSystem.id,
    sid: sapSystem.sid,
    sapSystem,
    tags: sapSystem.tags || [],
    databaseID: sapSystem.database_id,
    databaseSid: sapSystem.database_sid,
    width,
    nodes,
    edges,
    roots: Object.values(nodes)
      .filter(
        ({ kind, health: nodeHealth }) =>
          kind !== 'tier' && needsFixing(nodeHealth)
      )
      .map(({ key }) => key),
    pieces: {
      app: nodes['tier:app']?.health || null,
      appCluster: clusterHealth('app'),
      db: nodes['tier:db']?.health || null,
      dbCluster: clusterHealth('db'),
      hosts: tileHosts.length
        ? worst(tileHosts.map(({ health: h }) => h))
        : null,
    },
    health,
  };
};

const findProblems = (systems) => {
  const problems = new Map();
  systems.forEach((system) => {
    system.roots.forEach((key) => {
      const node = system.nodes[key];
      const known = problems.get(key) || {
        key,
        kind: node.kind,
        health: node.health,
        node,
        hits: [],
      };
      known.hits.push({ id: system.id, sid: system.sid });
      problems.set(key, known);
    });
  });
  return [...problems.values()].sort(
    (a, b) => RANK[b.health] - RANK[a.health] || b.hits.length - a.hits.length
  );
};

export const buildTopologies = ({
  sapSystems,
  applicationInstances,
  databaseInstances,
  hosts,
  clusters,
}) => {
  const context = { applicationInstances, databaseInstances, hosts, clusters };
  const indexes = indexLists(context);
  const systems = sortBy(sapSystems, 'sid').map((sapSystem) =>
    buildSystem(sapSystem, context, indexes)
  );

  const systemsByDatabase = groupBy(
    systems.filter(({ databaseID }) => databaseID),
    'databaseID'
  );
  systems.forEach((system) => {
    system.sharedWith = (systemsByDatabase[system.databaseID] || [])
      .filter((other) => other.id !== system.id)
      .map(({ id, sid }) => ({ id, sid }));
  });

  const problems = findProblems(systems);
  const problemKeysBySystem = groupBy(
    problems.flatMap(({ key, hits }) => hits.map(({ id }) => ({ id, key }))),
    'id'
  );
  systems.forEach((system) => {
    system.problemKeys = (problemKeysBySystem[system.id] || []).map(
      ({ key }) => key
    );
  });

  return { systems, byID: keyBy(systems, 'id'), problems };
};
