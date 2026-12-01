// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { demoTopologyLists } from './demoTopology';
import {
  ROW_Y,
  buildDatabaseView,
  buildSystem,
  buildTopologies,
  instanceRole,
  worst,
} from './model';

const NWQ = { id: 'nwq-id', sid: 'NWQ' };
const S4Q = { id: 's4q-id', sid: 'S4Q' };

const build = (change = (lists) => lists) =>
  buildTopologies(change(demoTopologyLists()));

const MORE_SIDS = ['S4A', 'S4B', 'S4C', 'S4E'];

const withMoreOnHDQ =
  (count = MORE_SIDS.length) =>
  (lists) => {
    const s4q = lists.sapSystems.find(({ sid }) => sid === 'S4Q');
    return {
      ...lists,
      sapSystems: [
        ...lists.sapSystems,
        ...MORE_SIDS.slice(0, count).map((sid) => ({
          ...s4q,
          id: `${sid.toLowerCase()}-id`,
          sid,
          health: 'passing',
        })),
      ],
    };
  };

const span = (a, b) => [Math.min(a, b), Math.max(a, b)];

const crossesBox = ({ x1, y1, x2, y2 }, { x, y, w, h }) => {
  const [left, right] = span(x1, x2);
  const [top, bottom] = span(y1, y2);
  return x1 === x2
    ? x1 > x && x1 < x + w && top < y + h && bottom > y
    : y1 > y && y1 < y + h && left < x + w && right > x;
};

const touch = (a, b) => {
  const [ax1, ax2] = span(a.x1, a.x2);
  const [ay1, ay2] = span(a.y1, a.y2);
  const [bx1, bx2] = span(b.x1, b.x2);
  const [by1, by2] = span(b.y1, b.y2);
  return ax1 <= bx2 && bx1 <= ax2 && ay1 <= by2 && by1 <= ay2;
};

const reachedFrom = (start, wires) => {
  const reached = new Set([start]);
  let grown = true;
  while (grown) {
    grown = false;
    wires.forEach((wire) => {
      if (
        !reached.has(wire) &&
        [...reached].some((each) => touch(each, wire))
      ) {
        reached.add(wire);
        grown = true;
      }
    });
  }
  return reached;
};

describe('buildTopologies', () => {
  describe('tiles', () => {
    it('makes one tile per SAP system, with its instances, hosts and clusters as nodes', () => {
      const { nodes } = build().byID['nwp-id'];

      expect(Object.keys(nodes).sort()).toEqual([
        'app:nwp-id:vmnwp01-id:00',
        'app:nwp-id:vmnwp02-id:10',
        'app:nwp-id:vmnwpapp01-id:01',
        'app:nwp-id:vmnwpapp02-id:02',
        'cluster:hana_cluster_hdp-id',
        'cluster:nwp_cluster-id',
        'db:hdp-id:vmhdp01-id:00',
        'db:hdp-id:vmhdp02-id:00',
        'host:vmhdp01-id',
        'host:vmhdp02-id',
        'host:vmnwp01-id',
        'host:vmnwp02-id',
        'host:vmnwpapp01-id',
        'host:vmnwpapp02-id',
        'tier:app',
        'tier:db',
      ]);
    });

    it('lists the systems by SID and by id', () => {
      const { systems, byID } = build();

      expect(systems.map(({ sid }) => sid)).toEqual([
        'BWP',
        'NWD',
        'NWP',
        'NWQ',
        'S4D',
        'S4P',
        'S4Q',
      ]);
      expect(byID['nwp-id']).toBe(systems[2]);
    });

    it('has the cluster as a node of kind cluster', () => {
      expect(build().byID['nwp-id'].nodes['cluster:nwp_cluster-id'].kind).toBe(
        'cluster'
      );
    });

    it('spans a host over the instances it runs', () => {
      const { nodes } = build().byID['bwp-id'];
      const host = nodes['host:vmbwpapp01-id'];
      const ascs = nodes['app:bwp-id:vmbwpapp01-id:00'];
      const abap = nodes['app:bwp-id:vmbwpapp01-id:01'];

      expect(host.x).toBe(Math.min(ascs.x, abap.x));
      expect(host.x + host.w).toBe(Math.max(ascs.x + ascs.w, abap.x + abap.w));
    });

    it('frames the hosts of a cluster', () => {
      const { nodes } = build().byID['nwp-id'];
      const frame = nodes['cluster:nwp_cluster-id'];

      ['host:vmnwp01-id', 'host:vmnwp02-id'].forEach((key) => {
        expect(nodes[key].x).toBeGreaterThan(frame.x);
        expect(nodes[key].x + nodes[key].w).toBeLessThan(frame.x + frame.w);
      });
      expect(nodes['host:vmnwpapp01-id'].x).toBeGreaterThanOrEqual(
        frame.x + frame.w
      );
    });

    it('names the SAP systems sharing its database', () => {
      const { byID } = build();

      expect(byID['nwq-id'].sharedWith).toEqual([S4Q]);
      expect(byID['s4q-id'].sharedWith).toEqual([NWQ]);
      expect(byID['nwp-id'].sharedWith).toEqual([]);
    });

    describe('neighbour band', () => {
      const withS4X = (lists) => ({
        ...lists,
        sapSystems: [
          ...lists.sapSystems,
          {
            ...lists.sapSystems.find(({ sid }) => sid === 'S4Q'),
            id: 's4x-id',
            sid: 'S4X',
            tenant: null,
          },
        ],
      });
      const bottomOf = ({ y, h }) => y + h;

      it('gives a SAP system without others on its database no band', () => {
        const nwp = build().byID['nwp-id'];

        expect(nwp.band).toBeNull();
        expect(nwp.nodes['tier:db'].y).toBe(ROW_Y.tier);
      });

      it('has one box per other SAP system using its database', () => {
        const { band } = build().byID['nwq-id'];

        expect(band.label).toBe('Other SAP systems using HDQ');
        expect(band.boxes).toEqual([
          expect.objectContaining({
            id: 's4q-id',
            sid: 'S4Q',
            health: 'warning',
            instances: 2,
            tenant: 'HDQ',
          }),
        ]);
      });

      it('opens the SAP system of each box', () => {
        const { band } = build(withS4X).byID['nwq-id'];

        expect(band.boxes.map(({ to }) => to)).toEqual([
          '/sap_systems/s4q-id',
          '/sap_systems/s4x-id',
        ]);
      });

      it('puts the other SAP systems in the worst health of their own first', () => {
        const { band, sharedWith } = build((lists) => {
          const withOther = withS4X(lists);
          return {
            ...withOther,
            sapSystems: withOther.sapSystems.map((system) =>
              system.sid === 'S4X' ? { ...system, health: 'critical' } : system
            ),
          };
        }).byID['nwq-id'];

        expect(band.boxes.map(({ sid, health }) => [sid, health])).toEqual([
          ['S4X', 'critical'],
          ['S4Q', 'warning'],
        ]);
        expect(sharedWith.map(({ sid }) => sid)).toEqual(['S4X', 'S4Q']);
      });

      it('shows at most three other SAP systems, and one box opening the database for the rest', () => {
        const { band } = build(withMoreOnHDQ()).byID['nwq-id'];
        const more = band.boxes[3];

        expect(band.boxes.map(({ sid }) => sid)).toEqual([
          'S4Q',
          'S4A',
          'S4B',
          '+2 more',
        ]);
        expect(more).toMatchObject({ more: 2, to: '/databases/hdq-id' });
        expect(band.wires).toContainEqual(
          expect.objectContaining({ key: `nbr:${more.id}` })
        );
      });

      it('keeps the tile no wider with six SAP systems on its database than with three boxes and the rest', () => {
        const six = build(withMoreOnHDQ()).byID['nwq-id'];
        const five = build(withMoreOnHDQ(3)).byID['nwq-id'];
        const right = Math.max(...six.band.boxes.map(({ x, w }) => x + w));

        expect(five.band.boxes).toHaveLength(4);
        expect(six.band.boxes).toHaveLength(4);
        expect(six.width).toBe(five.width);
        expect(six.width).toBeLessThanOrEqual(right + 16);
      });

      it('leaves the tenant out when the other SAP system has none', () => {
        const { band } = build(withS4X).byID['nwq-id'];

        expect(band.boxes.map(({ sid, tenant }) => [sid, tenant])).toEqual([
          ['S4Q', 'HDQ'],
          ['S4X', null],
        ]);
      });

      it('moves everything below the band down by its height', () => {
        const lists = demoTopologyLists();
        const alone = buildSystem(
          lists.sapSystems.find(({ sid }) => sid === 'NWQ'),
          lists
        );
        const banded = buildTopologies(lists).byID['nwq-id'];
        const shift = banded.height - alone.height;

        expect(shift).toBeGreaterThan(0);
        Object.values(alone.nodes).forEach(({ key, y }) => {
          expect(banded.nodes[key].y - y).toBe(shift);
        });
        alone.edges.forEach(({ key, from, y1, y2 }) => {
          const edge = banded.edges.find((moved) => moved.key === key);
          expect(edge.y1 - y1).toBe(from === 'sys' ? 0 : shift);
          expect(edge.y2 - y2).toBe(shift);
        });
        expect(banded.band.boxes[0].y).toBeGreaterThan(ROW_Y.sep);
        expect(Math.max(...banded.band.boxes.map(bottomOf))).toBeLessThan(
          Math.min(...Object.values(banded.nodes).map(({ y }) => y))
        );
      });

      it('joins the boxes in one line to the top of the database tier', () => {
        const { band, nodes } = build(withS4X).byID['nwq-id'];
        const tier = nodes['tier:db'];
        const intoTier = band.wires.filter(({ y2 }) => y2 === tier.y);

        expect(intoTier).toHaveLength(1);
        expect(intoTier[0].x2).toBeGreaterThan(tier.x);
        expect(intoTier[0].x2).toBeLessThan(tier.x + tier.w);

        const busY = intoTier[0].y1;
        const bus = band.wires.find(({ y1, y2 }) => y1 === busY && y2 === busY);
        band.boxes.forEach((box) => {
          const centre = box.x + box.w / 2;
          expect(band.wires).toContainEqual(
            expect.objectContaining({
              x1: centre,
              y1: bottomOf(box),
              x2: centre,
              y2: busY,
            })
          );
          expect(bus.x1).toBeLessThanOrEqual(centre);
          expect(bus.x2).toBeGreaterThanOrEqual(centre);
        });
        band.wires.forEach(({ y1, y2 }) => {
          expect(Math.max(y1, y2)).toBeLessThanOrEqual(tier.y);
        });
      });

      it('keeps the boxes above the database tier and clear of its link to the SAP system', () => {
        const { band, nodes, edges } = build().byID['nwq-id'];
        const tier = nodes['tier:db'];
        const link = edges.find(({ key }) => key === 'sys>tier:db');

        band.boxes.forEach(({ x, w }) => {
          expect(x).toBeGreaterThanOrEqual(tier.x);
          expect(x + w).toBeLessThanOrEqual(tier.x + tier.w);
          expect(link.x1 < x || link.x1 > x + w).toBe(true);
        });
        expect(link.y1).toBe(ROW_Y.sep);
        expect(link.y2).toBe(tier.y);
      });

      it('widens the drawing when the boxes do not fit', () => {
        const { band, width } = build(withS4X).byID['nwq-id'];

        band.boxes.forEach(({ x, w }) => {
          expect(x + w).toBeLessThan(width);
        });
      });
    });

    it('marks the path from a failing instance up to its SAP system', () => {
      const nwp = build().byID['nwp-id'];

      expect(
        nwp.edges
          .filter(({ cause }) => cause)
          .map(({ key, cause }) => [key, cause])
      ).toEqual([
        ['sys>tier:app', 'critical'],
        ['tier:app>app:nwp-id:vmnwp02-id:10', 'critical'],
      ]);
      expect(nwp.health).toBe('critical');
    });

    it('gives the database bar the health of the database itself, and still marks the path of a failing instance', () => {
      const nwq = build((lists) => ({
        ...lists,
        databases: lists.databases.map((database) =>
          database.sid === 'HDQ' ? { ...database, health: 'passing' } : database
        ),
        databaseInstances: lists.databaseInstances.map((instance) =>
          instance.host_id === 'vmhdq02-id'
            ? { ...instance, status: 'red' }
            : instance
        ),
      })).byID['nwq-id'];
      const causeOf = (key) => nwq.edges.find((edge) => edge.key === key).cause;

      expect(nwq.nodes['tier:db'].health).toBe('passing');
      expect(nwq.pieces.db).toBe('passing');
      expect(nwq.nodes['db:hdq-id:vmhdq02-id:00'].health).toBe('critical');
      expect(causeOf('tier:db>db:hdq-id:vmhdq02-id:00')).toBe('critical');
      expect(causeOf('sys>tier:db')).toBe('critical');
      expect(nwq.nodes['tier:app'].health).toBe('passing');
    });

    it('gives the database bar an unknown health for a database missing from the list', () => {
      const nwq = build((lists) => ({ ...lists, databases: [] })).byID[
        'nwq-id'
      ];

      expect(nwq.nodes['tier:db'].health).toBe('unknown');
    });

    it('takes the health of the SAP system itself, and still marks the path of a failing host', () => {
      const nwd = build((lists) => ({
        ...lists,
        hosts: lists.hosts.map((host) =>
          host.id === 'vmnwd01-id' ? { ...host, health: 'critical' } : host
        ),
      })).byID['nwd-id'];

      expect(nwd.sapSystem.health).toBe('passing');
      expect(nwd.health).toBe('passing');
      expect(nwd.nodes['host:vmnwd01-id'].health).toBe('critical');
      expect(nwd.edges.find(({ key }) => key === 'sys>tier:app').cause).toBe(
        'critical'
      );
    });

    it('keeps the lists it was built from, for the cluster view', () => {
      const lists = demoTopologyLists();
      const topologies = buildTopologies(lists);

      expect(topologies.lists).toEqual({
        hosts: lists.hosts,
        clusters: lists.clusters,
        applicationInstances: lists.applicationInstances,
        databaseInstances: lists.databaseInstances,
        databases: lists.databases,
      });
    });

    it('has neither maintenance health nor windows', () => {
      const { systems } = build();

      systems.forEach((system) => {
        expect(system.health).not.toBe('maintenance');
        expect(system).not.toHaveProperty('maintenance');
        expect(system).not.toHaveProperty('pos');
        Object.values(system.nodes).forEach((node) => {
          expect(node.health).not.toBe('maintenance');
          expect(node).not.toHaveProperty('windows');
        });
      });
    });

    it('builds a SAP system whose database is not registered', () => {
      const { byID } = build((lists) => ({
        ...lists,
        sapSystems: lists.sapSystems.map((system) =>
          system.sid === 'NWP'
            ? { ...system, database_id: 'missing-id' }
            : system
        ),
      }));

      expect(byID['nwp-id'].pieces.db).toBeNull();
      expect(byID['nwp-id'].nodes['tier:app']).toBeDefined();
    });

    it('builds one SAP system on its own as it does among all of them', () => {
      const lists = demoTopologyLists();
      const nwp = lists.sapSystems.find(({ sid }) => sid === 'NWP');
      const { sharedWith, problemKeys, ...expected } =
        buildTopologies(lists).byID['nwp-id'];

      expect(buildSystem(nwp, lists)).toEqual(expected);
    });

    it('builds an instance on a host that is missing', () => {
      const { byID } = build((lists) => ({
        ...lists,
        hosts: lists.hosts.filter(({ id }) => id !== 'vmnwp01-id'),
      }));

      expect(byID['nwp-id'].nodes['app:nwp-id:vmnwp01-id:00']).toBeDefined();
      expect(byID['nwp-id'].nodes['host:vmnwp01-id']).toBeUndefined();
    });
  });

  describe('problems', () => {
    it('finds nothing to fix when every piece is passing', () => {
      const { problems } = buildTopologies({
        ...demoTopologyLists(),
        sapSystems: demoTopologyLists().sapSystems.filter(
          ({ sid }) => sid === 'NWD'
        ),
      });

      expect(problems).toEqual([]);
    });

    it('lists a failing application instance', () => {
      expect(build().problems).toContainEqual(
        expect.objectContaining({
          key: 'app:nwp-id:vmnwp02-id:10',
          kind: 'app',
          health: 'critical',
          hits: [{ id: 'nwp-id', sid: 'NWP' }],
        })
      );
    });

    it('lists a shared database instance once, with every SAP system it serves', () => {
      const problem = build().problems.find(
        ({ key }) => key === 'db:hdq-id:vmhdq02-id:00'
      );

      expect(problem).toEqual(
        expect.objectContaining({ health: 'warning', hits: [NWQ, S4Q] })
      );
    });

    it('gives each system the keys of its problems', () => {
      const { byID } = build();

      expect(byID['nwq-id'].problemKeys).toContain('db:hdq-id:vmhdq02-id:00');
      expect(byID['nwd-id'].problemKeys).toEqual([]);
    });

    it('ignores pieces in unknown health', () => {
      const { problems } = build();

      expect(problems.some(({ key }) => key.startsWith('app:s4d-id'))).toBe(
        false
      );
    });

    it('lists critical pieces first, then the pieces that hit more SAP systems', () => {
      expect(build().problems.map(({ key }) => key)).toEqual([
        'app:nwp-id:vmnwp02-id:10',
        'cluster:nwp_cluster-id',
        'host:vms4d01-id',
        'host:vmhs4d01-id',
        'db:hdq-id:vmhdq02-id:00',
        'cluster:hana_cluster_hdq-id',
        'host:vmhbwp01-id',
      ]);
    });
  });

  describe('database view', () => {
    const topologies = build();
    const nwq = topologies.byID['nwq-id'];
    const s4q = topologies.byID['s4q-id'];
    const view = buildDatabaseView('hdq-id', topologies, [nwq, s4q]);
    const HDQ_KEYS = [
      'cluster:hana_cluster_hdq-id',
      'db:hdq-id:vmhdq01-id:00',
      'db:hdq-id:vmhdq02-id:00',
      'host:vmhdq01-id',
      'host:vmhdq02-id',
      'tier:db',
    ];

    it('draws only the database side', () => {
      expect(Object.keys(view.nodes).sort()).toEqual(HDQ_KEYS);
    });

    it('is the view of the database', () => {
      expect(view).toMatchObject({
        mode: 'database',
        id: 'hdq-id',
        sid: 'HDQ',
        databaseID: 'hdq-id',
        databaseSid: 'HDQ',
      });
    });

    it('takes the health of the database itself, on the view and on its bar', () => {
      const calm = build((lists) => ({
        ...lists,
        databases: lists.databases.map((database) =>
          database.sid === 'HDQ' ? { ...database, health: 'passing' } : database
        ),
        hosts: lists.hosts.map((host) =>
          host.id === 'vmhdq01-id' ? { ...host, health: 'critical' } : host
        ),
        clusters: lists.clusters.map((cluster) =>
          cluster.name === 'hana_cluster_hdq'
            ? { ...cluster, health: 'critical' }
            : cluster
        ),
      }));
      const passing = buildDatabaseView('hdq-id', calm, [calm.byID['nwq-id']]);

      expect(passing.health).toBe('passing');
      expect(passing.nodes['tier:db'].health).toBe('passing');
      expect(passing.nodes['cluster:hana_cluster_hdq-id'].health).toBe(
        'critical'
      );
      expect(passing.nodes['host:vmhdq01-id'].health).toBe('critical');
      expect(view.health).toBe('warning');
    });

    it('takes an unknown health for a database missing from the list', () => {
      const missing = build((lists) => ({ ...lists, databases: [] }));

      expect(buildDatabaseView('hdq-id', missing, []).health).toBe('unknown');
    });

    it('has no header: the bar is the root, at the top, and no line leaves it upwards', () => {
      const alone = buildDatabaseView('hdq-id', topologies, []);
      const tier = view.nodes['tier:db'];

      [view, alone].forEach(({ edges }) => {
        expect(edges.filter(({ from }) => from === 'sys')).toEqual([]);
      });
      expect(alone.nodes['tier:db'].y).toBeLessThan(ROW_Y.sep);
      expect(
        Math.max(...view.band.boxes.map(({ y, h }) => y + h))
      ).toBeLessThan(tier.y);
      expect(Math.min(...view.band.boxes.map(({ y }) => y))).toBeLessThan(
        ROW_Y.sep
      );
      expect(view.band.wires.filter(({ y2 }) => y2 === tier.y)).toHaveLength(1);
    });

    it('aligns the database side to the left of the drawing', () => {
      const xs = Object.values(view.nodes).map(({ x }) => x);

      expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
      expect(view.nodes['tier:db'].x).toBeLessThan(32);
      expect(view.nodes['tier:app']).toBeUndefined();
    });

    it('draws the same database side with or without SAP systems using it', () => {
      const alone = buildDatabaseView('hdq-id', topologies, []);
      const shift = view.nodes['tier:db'].y - alone.nodes['tier:db'].y;

      expect(Object.keys(alone.nodes).sort()).toEqual(HDQ_KEYS);
      Object.values(alone.nodes).forEach(({ key, x, y }) => {
        expect(view.nodes[key].x).toBe(x);
        expect(view.nodes[key].y - y).toBe(shift);
      });
    });

    it('lists every SAP system using the database, in the given order', () => {
      expect(view.band.label).toBe('SAP systems using HDQ');
      expect(view.band.boxes.map(({ id }) => id)).toEqual(['nwq-id', 's4q-id']);
      expect(
        buildDatabaseView('hdq-id', topologies, [s4q, nwq]).band.boxes.map(
          ({ id }) => id
        )
      ).toEqual(['s4q-id', 'nwq-id']);
    });

    it('keeps the boxes and the nodes inside the drawing', () => {
      [...Object.values(view.nodes), ...view.band.boxes].forEach(({ x, w }) => {
        expect(x + w).toBeLessThanOrEqual(view.width);
      });
      Object.values(view.nodes).forEach(({ y, h }) => {
        expect(y + h).toBeLessThan(view.height);
      });
    });

    it('keeps only the problems of the database side', () => {
      const failing = build((lists) => ({
        ...lists,
        applicationInstances: lists.applicationInstances.map((instance) =>
          instance.sid === 'NWQ' && instance.instance_number === '10'
            ? { ...instance, status: 'red' }
            : instance
        ),
      }));

      expect(failing.byID['nwq-id'].problemKeys).toContain(
        'app:nwq-id:vmnwqcs02-id:10'
      );
      expect(
        buildDatabaseView('hdq-id', failing, [
          failing.byID['nwq-id'],
        ]).problemKeys.sort()
      ).toEqual(['cluster:hana_cluster_hdq-id', 'db:hdq-id:vmhdq02-id:00']);
    });

    describe('a database that six SAP systems use', () => {
      const crowded = build(withMoreOnHDQ());
      const users = crowded.systems.filter(
        ({ databaseID }) => databaseID === 'hdq-id'
      );
      const wide = buildDatabaseView('hdq-id', crowded, users);
      const three = buildDatabaseView('hdq-id', crowded, users.slice(0, 3));
      const tier = wide.nodes['tier:db'];

      it('wraps the boxes into two rows instead of widening the drawing', () => {
        const rows = [...new Set(wide.band.boxes.map(({ y }) => y))];

        expect(users).toHaveLength(6);
        expect(wide.band.boxes).toHaveLength(6);
        expect(rows).toHaveLength(2);
        expect(wide.width).toBe(three.width);
        wide.band.boxes.forEach(({ x, y, w, h }) => {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x + w).toBeLessThanOrEqual(wide.width);
          expect(y + h).toBeLessThan(tier.y);
        });
      });

      it('moves the drawing down by the extra row', () => {
        Object.values(three.nodes).forEach(({ key, y }) => {
          expect(wide.nodes[key].y).toBeGreaterThan(y);
        });
        expect(wide.height - three.height).toBe(
          wide.nodes['tier:db'].y - three.nodes['tier:db'].y
        );
      });

      it('wires every box to the bar without crossing another box', () => {
        const drop = wide.band.wires.find(({ key }) => key === 'drop');

        expect(drop.y2).toBe(tier.y);
        expect(drop.x2).toBeGreaterThan(tier.x);
        expect(drop.x2).toBeLessThan(tier.x + tier.w);
        expect(reachedFrom(drop, wide.band.wires).size).toBe(
          wide.band.wires.length
        );
        wide.band.boxes.forEach((box) => {
          expect(wide.band.wires).toContainEqual(
            expect.objectContaining({ key: `nbr:${box.id}`, y1: box.y + box.h })
          );
          wide.band.wires.forEach((wire) => {
            expect(crossesBox(wire, box)).toBe(false);
          });
        });
      });
    });

    describe('a database that no SAP system uses', () => {
      const unused = build((lists) => ({
        ...lists,
        sapSystems: lists.sapSystems.filter(({ sid }) => sid !== 'NWP'),
        applicationInstances: lists.applicationInstances.filter(
          ({ sid }) => sid !== 'NWP'
        ),
      }));
      const hdp = buildDatabaseView('hdp-id', unused, []);

      it('draws its instances, hosts and cluster from the database itself', () => {
        expect(hdp).toMatchObject({
          mode: 'database',
          id: 'hdp-id',
          sid: 'HDP',
        });
        expect(Object.keys(hdp.nodes).sort()).toEqual([
          'cluster:hana_cluster_hdp-id',
          'db:hdp-id:vmhdp01-id:00',
          'db:hdp-id:vmhdp02-id:00',
          'host:vmhdp01-id',
          'host:vmhdp02-id',
          'tier:db',
        ]);
      });

      it('leaves the band of SAP systems out', () => {
        expect(hdp.band).toBeNull();
      });

      it('gives no view for a database without instances', () => {
        expect(buildDatabaseView('missing-id', unused, [])).toBeNull();
      });
    });
  });

  describe('helpers', () => {
    it('picks the worst health', () => {
      expect(worst('passing', 'warning', 'unknown')).toBe('warning');
      expect(worst()).toBe('passing');
    });

    it('names the role of an application instance', () => {
      expect(instanceRole('MESSAGESERVER|ENQUE')).toBe('ASCS');
      expect(instanceRole('ENQREP')).toBe('ERS');
      expect(instanceRole('ABAP|ICMAN')).toBe('App server');
      expect(instanceRole()).toBe('Instance');
    });
  });
});
