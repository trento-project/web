// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { demoTopologyLists } from './demoTopology';
import { buildSystem, buildTopologies, instanceRole, worst } from './model';

const NWQ = { id: 'nwq-id', sid: 'NWQ' };
const S4Q = { id: 's4q-id', sid: 'S4Q' };

const build = (change = (lists) => lists) =>
  buildTopologies(change(demoTopologyLists()));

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
