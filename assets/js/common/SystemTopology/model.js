// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  chunk,
  clamp,
  groupBy,
  keyBy,
  mapValues,
  minBy,
  sortBy,
  uniq,
} from 'lodash';

import { plural } from './labels';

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

export const STATUS_HEALTH = {
  green: 'passing',
  yellow: 'warning',
  red: 'critical',
  gray: 'unknown',
};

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
const FRAME_BELOW = 15;
const PAD_BOTTOM = 13;
const BAND = { height: 44, label: 9, top: 12, gap: 6, clearance: 8 };
export const NEIGHBOUR = { w: 72, h: 22 };
const BAND_ROW_GAP = 8;
export const BAND_ROW_STEP = NEIGHBOUR.h + BAND_ROW_GAP;
const MAX_NEIGHBOURS = 3;
const SYSTEM_LAYOUT = {
  minWidth: TILE_MIN_WIDTH,
  column: COLUMN,
  tierGap: TIER_GAP,
};
const DATABASE_LAYOUT = { minWidth: 0, column: 70, tierGap: 0 };
const DATABASE_MIN_WIDTH = 200;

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
  databases = [],
  hosts,
  clusters,
}) => ({
  applicationInstancesBySystem: groupBy(applicationInstances, 'sap_system_id'),
  databaseInstancesByDatabase: groupBy(databaseInstances, 'database_id'),
  databasesByID: keyBy(databases, 'id'),
  hostsByID: keyBy(hosts, 'id'),
  clustersByID: keyBy(clusters, 'id'),
});

export const buildSystem = (
  sapSystem,
  context,
  indexes = indexLists(context),
  layout = SYSTEM_LAYOUT
) => {
  const {
    applicationInstancesBySystem,
    databaseInstancesByDatabase,
    databasesByID,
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

  const { minWidth, column: columnBasis, tierGap } = layout;
  const count = Math.max(columns.length, 1);
  const width = Math.max(minWidth, 2 * PAD_X + tierGap + count * columnBasis);
  const columnWidth = (width - 2 * PAD_X - tierGap) / count;
  const w = Math.min(columnWidth - 6, 64);
  columns.forEach((column, index) => {
    column.cx =
      PAD_X +
      columnWidth * index +
      columnWidth / 2 +
      (column.tier === 'db' ? tierGap : 0);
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
        h: Y.host + Y.hostH + FRAME_BELOW - (Y.inst - 7),
        health: cluster.health || 'unknown',
      };
    }
  );

  if (nodes['tier:app'])
    nodes['tier:app'].health = worst(
      Object.values(nodes)
        .filter(({ kind }) => kind === 'app')
        .map(({ health }) => health)
    );
  if (nodes['tier:db'])
    nodes['tier:db'].health =
      databasesByID[sapSystem.database_id]?.health || 'unknown';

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

  return {
    mode: 'system',
    id: sapSystem.id,
    sid: sapSystem.sid,
    sapSystem,
    tags: sapSystem.tags || [],
    databaseID: sapSystem.database_id,
    databaseSid: sapSystem.database_sid,
    width,
    height: Y.host + Y.hostH + FRAME_BELOW + PAD_BOTTOM,
    band: null,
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
    health: sapSystem.health || 'unknown',
  };
};

export const bandRowSize = (room, gap) =>
  Math.max(MAX_NEIGHBOURS, Math.floor((room + gap) / (NEIGHBOUR.w + gap)));

export const bandRowWidth = (count, perRow, gap) =>
  Math.min(count, perRow) * (NEIGHBOUR.w + gap) - gap;

export const layoutBand = (items, { x0, top, perRow, gap, dropX, targetY }) => {
  const boxes = items.map((item, index) => ({
    ...item,
    x: x0 + (index % perRow) * (NEIGHBOUR.w + gap),
    y: top + Math.floor(index / perRow) * BAND_ROW_STEP,
    w: NEIGHBOUR.w,
    h: NEIGHBOUR.h,
  }));
  const rows = chunk(boxes, perRow);
  const last = rows.length - 1;
  const trunkX = x0 + NEIGHBOUR.w + gap / 2;
  const busY = (row) =>
    row < last
      ? rows[row][0].y + NEIGHBOUR.h + BAND_ROW_GAP / 2
      : (rows[last][0].y + NEIGHBOUR.h + targetY) / 2;
  const idsOf = (list) => list.map(({ id }) => id);
  const line = (key, boxIDs, [x1, y1], [x2, y2]) => ({
    key,
    boxIDs,
    x1,
    y1,
    x2,
    y2,
  });

  const wires = rows.flatMap((row, index) => {
    const y = busY(index);
    const centres = row.map(({ x }) => x + NEIGHBOUR.w / 2);
    const ends = [
      ...centres,
      ...(last > 0 ? [trunkX] : []),
      ...(index === last ? [dropX] : []),
    ];
    const left = Math.min(...ends);
    const right = Math.max(...ends);
    return [
      ...row.map((box, at) =>
        line(
          `nbr:${box.id}`,
          [box.id],
          [centres[at], box.y + NEIGHBOUR.h],
          [centres[at], y]
        )
      ),
      ...(right - left > 0.5
        ? [
            index === last
              ? line('bus', idsOf(boxes), [left, y], [right, y])
              : line(`bus:${index}`, idsOf(row), [left, y], [right, y]),
          ]
        : []),
    ];
  });
  if (last > 0)
    wires.push(
      line(
        'trunk',
        idsOf(boxes.slice(0, last * perRow)),
        [trunkX, busY(0)],
        [trunkX, busY(last)]
      )
    );
  wires.push(line('drop', idsOf(boxes), [dropX, busY(last)], [dropX, targetY]));
  return { boxes, wires };
};

const neighbourBox = (other) => ({
  id: other.id,
  sid: other.sid,
  health: other.health,
  instances: Object.values(other.nodes).filter(({ kind }) => kind === 'app')
    .length,
  tenant: other.sapSystem?.tenant || null,
  to: `/sap_systems/${other.id}`,
});

const moreBox = (count, { databaseID, databaseSid }) => ({
  id: 'more',
  sid: `+${count} more`,
  more: count,
  health: null,
  name: `Go to ${databaseSid} for ${plural(count, 'more SAP system')}`,
  sub: `Open ${databaseSid}`,
  to: `/databases/${databaseID}`,
});

const bandItems = (view, neighbours, wrap) =>
  wrap || neighbours.length <= MAX_NEIGHBOURS
    ? neighbours.map(neighbourBox)
    : [
        ...neighbours.slice(0, MAX_NEIGHBOURS).map(neighbourBox),
        moreBox(neighbours.length - MAX_NEIGHBOURS, view),
      ];

const withBand = (view, neighbours, label, { wrap = false } = {}) => {
  if (!view.nodes['tier:db'] || neighbours.length === 0) return view;

  const items = bandItems(view, neighbours, wrap);
  const perRow = wrap
    ? bandRowSize(view.width - 2 * PAD_X, BAND.gap)
    : items.length;
  const shift =
    BAND.height + (Math.ceil(items.length / perRow) - 1) * BAND_ROW_STEP;
  const nodes = mapValues(view.nodes, (node) => ({
    ...node,
    y: node.y + shift,
  }));
  const tier = nodes['tier:db'];
  const linkX = minBy(
    Object.values(nodes).filter(({ kind }) => kind === 'db'),
    'cx'
  ).cx;
  const edges = view.edges.map((edge) => {
    if (edge.from !== 'sys')
      return {
        ...edge,
        y1: edge.y1 + shift,
        y2: edge.y2 + shift,
      };
    const x = edge.to === 'tier:db' ? linkX : edge.x1;
    return { ...edge, x1: x, x2: x, y2: edge.y2 + shift };
  });

  const rowWidth = bandRowWidth(items.length, perRow, BAND.gap);
  const centred = tier.x + tier.w / 2 - rowWidth / 2;
  const x0 = wrap
    ? Math.max(PAD_X, centred)
    : Math.max(centred, linkX + BAND.clearance);
  const { boxes, wires } = layoutBand(items, {
    x0,
    top: ROW_Y.sep + BAND.top,
    perRow,
    gap: BAND.gap,
    dropX: clamp(
      x0 + rowWidth / 2,
      tier.x + BAND.gap,
      tier.x + tier.w - BAND.gap
    ),
    targetY: tier.y,
  });

  return {
    ...view,
    nodes,
    edges,
    width: Math.max(view.width, x0 + rowWidth + PAD_X),
    height: view.height + shift,
    band: {
      label,
      x: x0 + rowWidth / 2,
      y: ROW_Y.sep + BAND.label,
      boxes,
      wires,
    },
  };
};

const withoutHeader = (view) => {
  const up = ROW_Y.sep;
  const lift = (item) => ({ ...item, y: item.y - up });
  const liftLine = (line) => ({ ...line, y1: line.y1 - up, y2: line.y2 - up });
  return {
    ...view,
    nodes: mapValues(view.nodes, lift),
    edges: view.edges.map(liftLine),
    band: view.band && {
      ...view.band,
      y: view.band.y - up,
      boxes: view.band.boxes.map(lift),
      wires: view.band.wires.map(liftLine),
    },
    height: view.height - up,
  };
};

export const buildDatabaseView = (id, { lists, problems }, users = []) => {
  const instances = lists.databaseInstances.filter(
    ({ database_id: databaseID }) => databaseID === id
  );
  if (instances.length === 0) return null;
  const { sid } = instances[0];
  const databasesByID = keyBy(lists.databases, 'id');
  const drawn = buildSystem(
    { id, sid, database_id: id, database_sid: sid },
    null,
    {
      applicationInstancesBySystem: {},
      databaseInstancesByDatabase: { [id]: instances },
      databasesByID,
      hostsByID: keyBy(lists.hosts, 'id'),
      clustersByID: keyBy(lists.clusters, 'id'),
    },
    DATABASE_LAYOUT
  );
  const view = withBand(
    {
      ...drawn,
      mode: 'database',
      sapSystem: null,
      edges: drawn.edges.filter(({ from }) => from !== 'sys'),
      problemKeys: problems
        .filter(({ key }) => drawn.nodes[key])
        .map(({ key }) => key),
      health: drawn.nodes['tier:db'].health,
    },
    users,
    `SAP systems using ${sid}`,
    { wrap: true }
  );
  return withoutHeader({
    ...view,
    width: Math.max(view.width, DATABASE_MIN_WIDTH),
  });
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
  databases = [],
  hosts,
  clusters,
}) => {
  const context = {
    applicationInstances,
    databaseInstances,
    databases,
    hosts,
    clusters,
  };
  const indexes = indexLists(context);
  const built = sortBy(sapSystems, 'sid').map((sapSystem) =>
    buildSystem(sapSystem, context, indexes)
  );

  const systemsByDatabase = groupBy(
    built.filter(({ databaseID }) => databaseID),
    'databaseID'
  );
  const systems = built.map((system) => {
    const others = sortBy(
      (systemsByDatabase[system.databaseID] || []).filter(
        (other) => other.id !== system.id
      ),
      ({ health }) => -RANK[health]
    );
    return {
      ...withBand(
        system,
        others,
        `Other SAP systems using ${system.databaseSid}`
      ),
      sharedWith: others.map(({ id, sid }) => ({ id, sid })),
    };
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

  return {
    systems,
    byID: keyBy(systems, 'id'),
    problems,
    lists: {
      hosts,
      clusters,
      applicationInstances,
      databaseInstances,
      databases,
    },
  };
};
