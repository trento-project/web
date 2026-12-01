// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { demoMultiSidLists, demoTopologyLists } from './demoTopology';
import { buildTopologies } from './model';
import { buildClusterView } from './clusterView';

const clusterOf = (lists, id) => lists.clusters.find((each) => each.id === id);

const viewOf = (id, change = (lists) => lists, base = demoTopologyLists) => {
  const lists = change(base());
  const topologies = buildTopologies(lists);
  return {
    view: buildClusterView(clusterOf(lists, id), topologies),
    topologies,
  };
};

const withCluster = (id, change) => (lists) => ({
  ...lists,
  clusters: lists.clusters.map((each) =>
    each.id === id ? change(each) : each
  ),
});

const bottomOf = ({ y, h }) => y + h;
const ofKinds = (view, ...kinds) =>
  Object.values(view.nodes).filter(({ kind }) => kinds.includes(kind));
const edgeOf = (view, key) => view.edges.find((edge) => edge.key === key);
const wireCauses = (view) =>
  Object.fromEntries(view.band.wires.map(({ key, cause }) => [key, cause]));

describe('buildClusterView', () => {
  describe('an ASCS/ERS cluster', () => {
    const { view, topologies } = viewOf('nwp_cluster-id');
    const ascs = view?.nodes['app:nwp-id:vmnwp01-id:00'];
    const ers = view?.nodes['app:nwp-id:vmnwp02-id:10'];
    const frame = view?.nodes['cluster:nwp_cluster-id'];

    it('is the view of the cluster, named after it', () => {
      expect(view).toMatchObject({
        mode: 'cluster',
        id: 'nwp_cluster-id',
        sid: 'nwp_cluster',
        rootKey: 'cluster:nwp_cluster-id',
        typeLabel: 'ASCS/ERS',
        provider: 'azure',
        nodeCount: 2,
        resourceCount: 9,
      });
    });

    it('draws the cluster, and a role bar and a host card per node', () => {
      expect(Object.keys(view.nodes).sort()).toEqual([
        'app:nwp-id:vmnwp01-id:00',
        'app:nwp-id:vmnwp02-id:10',
        'cluster:nwp_cluster-id',
        'host:vmnwp01-id',
        'host:vmnwp02-id',
      ]);
    });

    it('names each role bar after its instance and its features', () => {
      expect(ascs).toMatchObject({
        kind: 'app',
        label: 'ASCS 00',
        detail: 'MESSAGESERVER, ENQUE',
        role: 'ASCS',
        hostKey: 'host:vmnwp01-id',
        health: 'passing',
      });
      expect(ers).toMatchObject({
        label: 'ERS 10',
        detail: 'ENQREP',
        role: 'ERS',
        hostKey: 'host:vmnwp02-id',
        health: 'critical',
      });
    });

    it('puts the node of the ASCS left of the node of the ERS, each bar above its host card', () => {
      const ascsHost = view.nodes['host:vmnwp01-id'];

      expect(ascs.x).toBeLessThan(ers.x);
      expect(ascs.x).toBe(ascsHost.x);
      expect(ascs.w).toBe(ascsHost.w);
      expect(bottomOf(ascs)).toBeLessThan(ascsHost.y);
      expect(edgeOf(view, 'app:nwp-id:vmnwp01-id:00>host:vmnwp01-id')).toEqual(
        expect.objectContaining({
          x1: ascs.cx,
          y1: bottomOf(ascs),
          x2: ascs.cx,
          y2: ascsHost.y,
        })
      );
    });

    it('describes each node with its status, addresses and filesystem', () => {
      expect(view.nodes['host:vmnwp01-id']).toMatchObject({
        kind: 'host',
        name: 'vmnwp01',
        status: 'Online',
        health: 'passing',
        rows: [
          { label: 'IP', value: '10.80.1.21' },
          { label: 'Virtual IP', value: '10.80.1.25' },
          { label: 'Filesystem', value: '/usr/sap/NWP/ASCS00' },
        ],
      });
    });

    it('takes the node status of the hosts when all of them are offline', () => {
      const { view: offline } = viewOf('nwp_cluster-id', (lists) => ({
        ...lists,
        hosts: lists.hosts.map((host) =>
          host.cluster_id === 'nwp_cluster-id'
            ? { ...host, cluster_host_status: 'offline' }
            : host
        ),
      }));

      expect(offline.nodes['host:vmnwp01-id'].status).toBe('Offline');
    });

    it('lists the resources of each node with their state', () => {
      const resources = (key) =>
        view.nodes[key].resources.map(({ label, state, health }) => [
          label,
          state,
          health,
        ]);

      expect(resources('host:vmnwp01-id')).toEqual([
        ['stonith:external/sbd', 'Started', 'passing'],
        ['IPaddr2', 'Started', 'passing'],
        ['Filesystem', 'Started', 'passing'],
        ['SAPInstance', 'Started', 'passing'],
        ['azure-lb', 'Started', 'passing'],
      ]);
      expect(resources('host:vmnwp02-id')).toEqual([
        ['IPaddr2', 'Started', 'passing'],
        ['Filesystem', 'Started', 'passing'],
        ['SAPInstance', 'Stopped', 'critical'],
        ['azure-lb', 'Started', 'passing'],
      ]);
    });

    it('shows a failed resource by its status', () => {
      const { view: failed } = viewOf(
        'nwp_cluster-id',
        withCluster('nwp_cluster-id', (cluster) => ({
          ...cluster,
          details: {
            ...cluster.details,
            resources: cluster.details.resources.map((resource) =>
              resource.id === 'rsc_fs_NWP_ASCS00'
                ? { ...resource, status: 'Failed' }
                : resource
            ),
          },
        }))
      );

      expect(
        failed.nodes['host:vmnwp01-id'].resources.find(
          ({ label }) => label === 'Filesystem'
        )
      ).toMatchObject({ state: 'Failed', health: 'critical' });
    });

    it('gives the host cards the same height', () => {
      const [first, second] = ofKinds(view, 'host');

      expect(first.h).toBe(second.h);
      expect(first.y).toBe(second.y);
    });

    it('frames the columns, with room for its header above the bars', () => {
      expect(frame).toMatchObject({
        kind: 'cluster',
        hostIDs: ['vmnwp01-id', 'vmnwp02-id'],
        health: 'critical',
      });
      ofKinds(view, 'app', 'host').forEach((node) => {
        expect(node.x).toBeGreaterThan(frame.x);
        expect(node.x + node.w).toBeLessThan(frame.x + frame.w);
        expect(node.y).toBeGreaterThan(frame.y + 15);
        expect(bottomOf(node)).toBeLessThan(bottomOf(frame));
      });
    });

    it('draws the SAP system it runs as a box that opens it', () => {
      expect(view.band.label).toBe('SAP system this cluster protects');
      expect(view.band.title).toBe('SAP system');
      expect(view.band.boxes).toEqual([
        expect.objectContaining({
          id: 'nwp-id',
          sid: 'NWP',
          health: topologies.byID['nwp-id'].health,
          sub: '4 instances, database HDP',
          to: '/sap_systems/nwp-id',
        }),
      ]);
    });

    it('joins the box to the top of the cluster frame', () => {
      const [box] = view.band.boxes;
      const wire = (key) => view.band.wires.find((each) => each.key === key);

      expect(bottomOf(box)).toBeLessThan(frame.y);
      expect(wire('nbr:nwp-id').y1).toBe(bottomOf(box));
      expect(wire('drop').y2).toBe(frame.y);
    });

    it('shows the health of the cluster itself, whatever its pieces', () => {
      const { view: calm } = viewOf('nwp_cluster-id', (lists) => ({
        ...withCluster('nwp_cluster-id', (cluster) => ({
          ...cluster,
          health: 'passing',
        }))(lists),
        applicationInstances: lists.applicationInstances.map((instance) => ({
          ...instance,
          status: 'green',
        })),
        hosts: lists.hosts.map((host) =>
          host.id === 'vmnwp01-id' ? { ...host, health: 'warning' } : host
        ),
      }));

      expect(view.health).toBe('critical');
      expect(calm.nodes['host:vmnwp01-id'].health).toBe('warning');
      expect(calm.health).toBe('passing');
      expect(
        edgeOf(calm, 'app:nwp-id:vmnwp01-id:00>host:vmnwp01-id').cause
      ).toBe('warning');
    });

    it('keeps the problems of its drawn pieces', () => {
      expect([...view.problemKeys].sort()).toEqual([
        'app:nwp-id:vmnwp02-id:10',
        'cluster:nwp_cluster-id',
      ]);
    });

    it('marks the path from a failing piece to the SAP system', () => {
      expect(
        edgeOf(view, 'app:nwp-id:vmnwp02-id:10>host:vmnwp02-id').cause
      ).toBe('critical');
      expect(
        edgeOf(view, 'app:nwp-id:vmnwp01-id:00>host:vmnwp01-id').cause
      ).toBeNull();
      expect(wireCauses(view)).toEqual({
        'nbr:nwp-id': 'critical',
        drop: 'critical',
      });
    });

    it('keeps everything inside the drawing', () => {
      [...Object.values(view.nodes), ...view.band.boxes].forEach(
        ({ x, y, w, h }) => {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x + w).toBeLessThanOrEqual(view.width);
          expect(y + h).toBeLessThan(view.height);
        }
      );
    });

    it('draws a node that matches no host as a card in unknown health', () => {
      const { view: partial } = viewOf('nwp_cluster-id', (lists) => ({
        ...lists,
        hosts: lists.hosts.filter(({ id }) => id !== 'vmnwp02-id'),
      }));

      expect(partial.nodes['host:vmnwp02-id']).toBeUndefined();
      expect(partial.nodes['node:vmnwp02']).toMatchObject({
        kind: 'node',
        host: null,
        name: 'vmnwp02',
        health: 'unknown',
      });
      expect(partial.nodes['role:NWP:vmnwp02:ers']).toMatchObject({
        kind: 'role',
        label: 'ERS',
        hostKey: 'node:vmnwp02',
        health: null,
      });
    });

    it('draws the SAP system it does not know as a box without a link', () => {
      const { view: unknown } = viewOf('nwp_cluster-id', (lists) => ({
        ...lists,
        sapSystems: lists.sapSystems.filter(({ sid }) => sid !== 'NWP'),
      }));

      expect(unknown.band.boxes).toEqual([
        expect.objectContaining({
          sid: 'NWP',
          health: 'unknown',
          sub: 'Not registered',
          to: null,
        }),
      ]);
    });
  });

  describe('a HANA cluster', () => {
    const { view } = viewOf('hana_cluster_hdp-id');
    const primary = view?.nodes['db:hdp-id:vmhdp01-id:00'];
    const secondary = view?.nodes['db:hdp-id:vmhdp02-id:00'];

    it('names its type with its scenario', () => {
      expect(view).toMatchObject({
        sid: 'hana_cluster_hdp',
        typeLabel: 'HANA Scale Up Perf. Opt.',
        nodeCount: 2,
        resourceCount: 7,
      });
    });

    it('draws a site bar above each host card, the primary site first', () => {
      expect(Object.keys(view.nodes).sort()).toEqual([
        'cluster:hana_cluster_hdp-id',
        'db:hdp-id:vmhdp01-id:00',
        'db:hdp-id:vmhdp02-id:00',
        'host:vmhdp01-id',
        'host:vmhdp02-id',
      ]);
      expect(primary).toMatchObject({
        kind: 'db',
        label: 'Site NBG',
        detail: 'Primary',
        role: 'Primary',
        health: 'passing',
      });
      expect(secondary).toMatchObject({
        label: 'Site WDF',
        detail: 'Secondary',
        role: 'Secondary',
      });
      expect(primary.x).toBeLessThan(secondary.x);
    });

    it('puts the primary site first whatever the order of the nodes', () => {
      const { view: swapped } = viewOf(
        'hana_cluster_hdp-id',
        withCluster('hana_cluster_hdp-id', (cluster) => ({
          ...cluster,
          details: {
            ...cluster.details,
            nodes: [...cluster.details.nodes].reverse(),
          },
        }))
      );

      expect(swapped.nodes['db:hdp-id:vmhdp01-id:00'].x).toBeLessThan(
        swapped.nodes['db:hdp-id:vmhdp02-id:00'].x
      );
    });

    it('draws the system replication from the primary to the secondary site', () => {
      expect(view.edges.find(({ kind }) => kind === 'sr')).toMatchObject({
        from: primary.key,
        to: secondary.key,
        x1: primary.x + primary.w,
        x2: secondary.x,
        above: 'sync, logreplay',
        below: 'SOK',
        health: 'passing',
      });
    });

    it('shows a failing system replication', () => {
      const { view: hdq } = viewOf('hana_cluster_hdq-id');

      expect(hdq.edges.find(({ kind }) => kind === 'sr')).toMatchObject({
        below: 'SFAIL',
        health: 'critical',
      });
    });

    it('draws the system replication when the secondary node has failed', () => {
      const { view: failed } = viewOf('hana_cluster_hdp-id', (lists) =>
        withCluster('hana_cluster_hdp-id', (cluster) => ({
          ...cluster,
          details: {
            ...cluster.details,
            sites: undefined,
            secondary_sync_state: 'SFAIL',
            nodes: cluster.details.nodes.map((node) =>
              node.site === 'WDF' ? { ...node, hana_status: 'Failed' } : node
            ),
          },
        }))({
          ...lists,
          databaseInstances: lists.databaseInstances.map((instance) =>
            instance.system_replication === 'Secondary'
              ? { ...instance, system_replication: '' }
              : instance
          ),
        })
      );

      expect(failed.edges.find(({ kind }) => kind === 'sr')).toMatchObject({
        from: 'db:hdp-id:vmhdp01-id:00',
        to: 'db:hdp-id:vmhdp02-id:00',
        below: 'SFAIL',
        health: 'critical',
      });
    });

    it('draws no system replication without replication data', () => {
      const { view: plain } = viewOf(
        'hana_cluster_hdp-id',
        withCluster('hana_cluster_hdp-id', (cluster) => ({
          ...cluster,
          details: {
            ...cluster.details,
            system_replication_mode: null,
            system_replication_operation_mode: null,
            secondary_sync_state: null,
          },
        }))
      );

      expect(plain.edges.find(({ kind }) => kind === 'sr')).toBeUndefined();
    });

    it('shows the virtual IP on the node holding it', () => {
      expect(view.nodes['host:vmhdp01-id'].rows).toEqual([
        { label: 'IP', value: '10.80.1.11' },
        { label: 'Virtual IP', value: '10.80.1.13' },
      ]);
      expect(view.nodes['host:vmhdp02-id'].rows).toEqual([
        { label: 'IP', value: '10.80.1.12' },
      ]);
    });

    it('lists the resources of each node with their role', () => {
      expect(
        view.nodes['host:vmhdp02-id'].resources.map(({ label, state }) => [
          label,
          state,
        ])
      ).toEqual([
        ['SAPHana', 'Slave'],
        ['SAPHanaTopology', 'Started'],
      ]);
    });

    it('draws its database even when no SAP system uses it', () => {
      const { view: unused } = viewOf('hana_cluster_hdp-id', (lists) => ({
        ...lists,
        sapSystems: lists.sapSystems.filter(({ sid }) => sid !== 'NWP'),
        applicationInstances: lists.applicationInstances.filter(
          ({ sid }) => sid !== 'NWP'
        ),
      }));

      expect(Object.keys(unused.nodes).sort()).toEqual(
        Object.keys(view.nodes).sort()
      );
      expect(unused.band.boxes).toEqual([
        expect.objectContaining({
          sid: 'HDP',
          health: 'passing',
          to: '/databases/hdp-id',
        }),
      ]);
      expect(unused.problemKeys).toEqual([]);
    });

    it('leaves the band out when it knows nothing it protects', () => {
      const { view: alone } = viewOf('hana_cluster_hdp-id', (lists) => ({
        ...lists,
        databaseInstances: lists.databaseInstances.filter(
          ({ sid }) => sid !== 'HDP'
        ),
      }));

      expect(alone.band).toBeNull();
      expect(alone.nodes['cluster:hana_cluster_hdp-id'].y).toBeLessThan(
        view.nodes['cluster:hana_cluster_hdp-id'].y
      );
      expect(alone.nodes['role:vmhdp01']).toMatchObject({
        label: 'Site NBG',
        detail: 'Primary',
      });
    });

    it('draws the database it runs as a box that opens it', () => {
      expect(view.band.label).toBe('Database this cluster protects');
      expect(view.band.title).toBe('Database');
      expect(view.band.boxes).toEqual([
        expect.objectContaining({
          id: 'hdp-id',
          sid: 'HDP',
          health: 'passing',
          sub: '2 instances',
          to: '/databases/hdp-id',
        }),
      ]);
    });

    it('gives the database box the health of the database itself', () => {
      const { view: calm } = viewOf('hana_cluster_hdq-id', (lists) => ({
        ...lists,
        databases: lists.databases.map((database) =>
          database.sid === 'HDQ' ? { ...database, health: 'passing' } : database
        ),
        hosts: lists.hosts.map((host) =>
          host.id === 'vmhdq01-id' ? { ...host, health: 'critical' } : host
        ),
      }));
      const { view: missing } = viewOf('hana_cluster_hdq-id', (lists) => ({
        ...lists,
        databases: [],
      }));

      expect(calm.band.boxes[0].health).toBe('passing');
      expect(calm.nodes['host:vmhdq01-id'].health).toBe('critical');
      expect(missing.band.boxes[0].health).toBe('unknown');
    });

    it('gives the SAP system box the health of the SAP system itself', () => {
      const { view: calm } = viewOf('nwp_cluster-id', (lists) => ({
        ...lists,
        sapSystems: lists.sapSystems.map((system) =>
          system.sid === 'NWP' ? { ...system, health: 'passing' } : system
        ),
      }));

      expect(calm.band.boxes[0].health).toBe('passing');
      expect(calm.nodes['app:nwp-id:vmnwp02-id:10'].health).toBe('critical');
    });

    it('draws a node without a HANA instance last, with a bar of its own', () => {
      const { view: withMajorityMaker } = viewOf(
        'hana_cluster_hdp-id',
        (lists) =>
          withCluster('hana_cluster_hdp-id', (cluster) => ({
            ...cluster,
            details: {
              ...cluster.details,
              nodes: [
                {
                  ...cluster.details.nodes[0],
                  name: 'vmhdpmm',
                  site: null,
                  virtual_ip: null,
                  is_majority_maker: true,
                },
                ...cluster.details.nodes,
              ],
            },
          }))({
            ...lists,
            hosts: [
              ...lists.hosts,
              {
                ...lists.hosts.find(({ id }) => id === 'vmhdp02-id'),
                id: 'vmhdpmm-id',
                hostname: 'vmhdpmm',
              },
            ],
          })
      );
      const majorityMaker = withMajorityMaker.nodes['role:vmhdpmm'];

      expect(majorityMaker).toMatchObject({
        kind: 'role',
        label: 'Majority maker',
        detail: '',
        health: null,
      });
      expect(majorityMaker.x).toBeGreaterThan(
        withMajorityMaker.nodes['db:hdp-id:vmhdp02-id:00'].x
      );
    });

    it('lists the resources running on no node', () => {
      const { view: stopped } = viewOf(
        'hana_cluster_hdp-id',
        withCluster('hana_cluster_hdp-id', (cluster) => ({
          ...cluster,
          details: {
            ...cluster.details,
            resources: [
              ...cluster.details.resources,
              {
                ...cluster.details.resources[3],
                node: null,
                role: 'Stopped',
                status: null,
              },
            ],
          },
        }))
      );

      expect(stopped.nowhere).toEqual(['SAPHanaTopology']);
      expect(view.nowhere).toEqual([]);
    });
  });

  describe('a multi-SID ASCS/ERS cluster', () => {
    const { view } = viewOf('nwp_cluster-id', undefined, demoMultiSidLists);
    const barsOn = (hostKey) =>
      ofKinds(view, 'app', 'role')
        .filter((bar) => bar.hostKey === hostKey)
        .sort((a, b) => a.y - b.y);

    it('draws one box per SAP system it runs', () => {
      expect(view.band.label).toBe('SAP systems this cluster protects');
      expect(view.band.title).toBe('SAP systems');
      expect(view.band.boxes.map(({ sid, to }) => [sid, to])).toEqual([
        ['NWP', '/sap_systems/nwp-id'],
        ['NWQ', '/sap_systems/nwq-id'],
      ]);
    });

    it('stacks the roles of every SID on the node holding them, named with the SID', () => {
      expect(barsOn('host:vmnwp01-id').map(({ label }) => label)).toEqual([
        'NWP ASCS 00',
        'NWQ ERS 30',
      ]);
      expect(barsOn('host:vmnwp02-id').map(({ label }) => label)).toEqual([
        'NWP ERS 10',
        'NWQ ASCS 20',
      ]);
    });

    it('keeps the stacked bars apart and above the host cards', () => {
      const [upper, lower] = barsOn('host:vmnwp01-id');
      const card = view.nodes['host:vmnwp01-id'];

      expect(bottomOf(upper)).toBeLessThan(lower.y);
      expect(bottomOf(lower)).toBeLessThan(card.y);
    });

    it('lists the virtual IPs and filesystems of every SID on the node', () => {
      expect(view.nodes['host:vmnwp01-id'].rows).toEqual([
        { label: 'IP', value: '10.80.1.21' },
        { label: 'Virtual IP', value: '10.80.1.25' },
        { label: '', value: '10.80.1.28' },
        { label: 'Filesystem', value: '/usr/sap/NWP/ASCS00' },
        { label: '', value: '/usr/sap/NWQ/ERS30' },
      ]);
    });

    it('marks the path of a failing piece only to the SAP system it hits', () => {
      const { view: calm } = viewOf(
        'nwp_cluster-id',
        withCluster('nwp_cluster-id', (cluster) => ({
          ...cluster,
          health: 'passing',
        })),
        demoMultiSidLists
      );

      expect(wireCauses(calm)).toMatchObject({
        'nbr:nwp-id': 'critical',
        'nbr:nwq-id': null,
      });
    });
  });

  describe('an ASCS/ERS cluster holding six SAP systems', () => {
    const extraSids = ['SA1', 'SA2', 'SA3', 'SA4', 'SA5'];
    const { view: plain } = viewOf('nwp_cluster-id');
    const { view } = viewOf(
      'nwp_cluster-id',
      withCluster('nwp_cluster-id', (cluster) => ({
        ...cluster,
        details: {
          ...cluster.details,
          sap_systems: [
            ...cluster.details.sap_systems,
            ...extraSids.map((sid) => ({ sid, nodes: [] })),
          ],
        },
      }))
    );
    const frame = view.nodes['cluster:nwp_cluster-id'];

    it('wraps the boxes into rows instead of widening the drawing', () => {
      const rows = [...new Set(view.band.boxes.map(({ y }) => y))];

      expect(view.band.boxes).toHaveLength(6);
      expect(rows.length).toBeGreaterThan(1);
      expect(view.width).toBe(plain.width);
      view.band.boxes.forEach((box) => {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w).toBeLessThanOrEqual(view.width);
        expect(bottomOf(box)).toBeLessThan(frame.y);
      });
    });

    it('wires every box to the top of the frame without crossing another box', () => {
      const drop = view.band.wires.find(({ key }) => key === 'drop');
      const crosses = ({ x1, y1, x2, y2 }, { x, y, w, h }) =>
        x1 === x2
          ? x1 > x &&
            x1 < x + w &&
            Math.min(y1, y2) < y + h &&
            Math.max(y1, y2) > y
          : y1 > y &&
            y1 < y + h &&
            Math.min(x1, x2) < x + w &&
            Math.max(x1, x2) > x;

      expect(drop.y2).toBe(frame.y);
      view.band.boxes.forEach((box) => {
        expect(view.band.wires).toContainEqual(
          expect.objectContaining({ key: `nbr:${box.id}`, y1: bottomOf(box) })
        );
        view.band.wires.forEach((wire) => {
          expect(crosses(wire, box)).toBe(false);
        });
      });
    });

    it('carries the cause of the failing boxes on every wire down to the frame', () => {
      expect(view.band.wires.map(({ cause }) => cause)).toEqual(
        view.band.wires.map(() => 'critical')
      );
    });
  });

  it('gives no view for a cluster without details or of an unknown type', () => {
    const lists = demoTopologyLists();
    const topologies = buildTopologies(lists);
    const nwp = clusterOf(lists, 'nwp_cluster-id');

    expect(buildClusterView(nwp, topologies)).not.toBeNull();
    expect(buildClusterView({ ...nwp, details: null }, topologies)).toBeNull();
    expect(
      buildClusterView({ ...nwp, type: 'unknown' }, topologies)
    ).toBeNull();
    expect(buildClusterView(undefined, topologies)).toBeNull();
  });
});
