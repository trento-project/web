// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { buildDatabaseView, buildTopologies } from './model';
import { buildClusterView } from './clusterView';
import { demoTopologyLists } from './demoTopology';
import {
  HOSTS_NODE,
  levelOf,
  nodeOf,
  problemOf,
  spotlightOf,
  upFrom,
} from './focus';

const system = buildTopologies(demoTopologyLists()).byID['nwp-id'];

const spotlight = (key) => new Set(spotlightOf(system, nodeOf(system, key)));

describe('nodeOf', () => {
  it('gives the hosts piece for the hosts key', () => {
    expect(nodeOf(system, 'hosts')).toBe(HOSTS_NODE);
  });

  it('wraps the node behind a piece key', () => {
    expect(nodeOf(system, 'piece:cluster:nwp_cluster-id')).toEqual({
      key: 'piece:cluster:nwp_cluster-id',
      kind: 'piece',
      target: system.nodes['cluster:nwp_cluster-id'],
    });
  });

  it('gives the node of the system for any other key', () => {
    expect(nodeOf(system, 'host:vmnwp01-id')).toBe(
      system.nodes['host:vmnwp01-id']
    );
  });

  it('gives nothing for a missing key or a key the system does not have', () => {
    expect(nodeOf(system, null)).toBeNull();
    expect(nodeOf(system, 'host:elsewhere-id')).toBeNull();
    expect(nodeOf(system, 'piece:cluster:elsewhere-id')).toBeNull();
  });
});

describe('spotlightOf', () => {
  it('spotlights every host for the hosts piece', () => {
    expect(spotlight('hosts')).toEqual(
      new Set([
        'host:vmnwp01-id',
        'host:vmnwp02-id',
        'host:vmnwpapp01-id',
        'host:vmnwpapp02-id',
        'host:vmhdp01-id',
        'host:vmhdp02-id',
      ])
    );
  });

  it('spotlights a tier with its instances', () => {
    expect(spotlight('tier:app')).toEqual(
      new Set([
        'tier:app',
        'app:nwp-id:vmnwp01-id:00',
        'app:nwp-id:vmnwp02-id:10',
        'app:nwp-id:vmnwpapp01-id:01',
        'app:nwp-id:vmnwpapp02-id:02',
      ])
    );
    expect(spotlight('tier:db')).toEqual(
      new Set(['tier:db', 'db:hdp-id:vmhdp01-id:00', 'db:hdp-id:vmhdp02-id:00'])
    );
  });

  it('spotlights an instance with its tier and its host', () => {
    expect(spotlight('app:nwp-id:vmnwp02-id:10')).toEqual(
      new Set(['app:nwp-id:vmnwp02-id:10', 'tier:app', 'host:vmnwp02-id'])
    );
    expect(spotlight('db:hdp-id:vmhdp01-id:00')).toEqual(
      new Set(['db:hdp-id:vmhdp01-id:00', 'tier:db', 'host:vmhdp01-id'])
    );
  });

  it('spotlights a cluster piece with its hosts and the instances on them', () => {
    expect(spotlight('piece:cluster:nwp_cluster-id')).toEqual(
      new Set([
        'cluster:nwp_cluster-id',
        'host:vmnwp01-id',
        'host:vmnwp02-id',
        'app:nwp-id:vmnwp01-id:00',
        'app:nwp-id:vmnwp02-id:10',
      ])
    );
  });

  it('spotlights any other node alone', () => {
    expect(spotlight('host:vmnwp01-id')).toEqual(new Set(['host:vmnwp01-id']));
    expect(spotlight('cluster:nwp_cluster-id')).toEqual(
      new Set(['cluster:nwp_cluster-id'])
    );
  });
});

describe('levelOf', () => {
  it('opens the card of a host or a cluster', () => {
    expect(levelOf(system.nodes['host:vmnwp01-id'])).toBe(2);
    expect(levelOf(system.nodes['cluster:nwp_cluster-id'])).toBe(2);
  });

  it('stays at the level of the system for anything else', () => {
    expect(levelOf(null)).toBe(1);
    expect(levelOf(system.nodes['tier:app'])).toBe(1);
    expect(levelOf(HOSTS_NODE)).toBe(1);
    expect(levelOf(nodeOf(system, 'piece:cluster:nwp_cluster-id'))).toBe(1);
    expect(levelOf(system.nodes['app:nwp-id:vmnwp02-id:10'])).toBe(1);
  });
});

describe('in the cluster view', () => {
  const lists = demoTopologyLists();
  const topologies = buildTopologies(lists);
  const view = buildClusterView(
    lists.clusters.find(({ id }) => id === 'nwp_cluster-id'),
    topologies
  );

  it('stays at the level of the whole drawing for a host', () => {
    expect(levelOf(view.nodes['host:vmnwp01-id'], view)).toBe(1);
  });

  it('takes the cluster itself for no focus', () => {
    expect(nodeOf(view, 'cluster:nwp_cluster-id')).toBeNull();
    expect(nodeOf(view, 'host:vmnwp01-id')).toBe(view.nodes['host:vmnwp01-id']);
  });

  it('finds a problem of the cluster pieces', () => {
    expect(
      problemOf(topologies, view, 'app:nwp-id:vmnwp02-id:10')
    ).toMatchObject({ key: 'app:nwp-id:vmnwp02-id:10' });
    expect(problemOf(topologies, view, 'db:hdq-id:vmhdq02-id:00')).toBeNull();
  });
});

describe('problemOf', () => {
  const topologies = buildTopologies(demoTopologyLists());

  it('finds a problem that hits the SAP system', () => {
    expect(
      problemOf(topologies, system, 'app:nwp-id:vmnwp02-id:10')
    ).toMatchObject({
      key: 'app:nwp-id:vmnwp02-id:10',
      hits: [{ id: 'nwp-id', sid: 'NWP' }],
    });
  });

  it('finds a problem of the database side in the database view', () => {
    const nwq = topologies.byID['nwq-id'];
    const view = buildDatabaseView(nwq, [nwq, topologies.byID['s4q-id']]);

    expect(
      problemOf(topologies, view, 'db:hdq-id:vmhdq02-id:00')
    ).toMatchObject({ key: 'db:hdq-id:vmhdq02-id:00' });
    expect(problemOf(topologies, view, 'app:nwp-id:vmnwp02-id:10')).toBeNull();
  });

  it('finds nothing for a problem of another SAP system', () => {
    expect(problemOf(topologies, system, 'db:hdq-id:vmhdq02-id:00')).toBeNull();
    expect(problemOf(topologies, system, 'host:vmnwp01-id')).toBeNull();
  });
});

describe('upFrom', () => {
  it('goes from a node or a problem back to the system', () => {
    expect(upFrom({ nodeKey: 'host:vmnwp01-id', problemKey: null })).toEqual({
      nodeKey: null,
      problemKey: null,
    });
    expect(
      upFrom({ nodeKey: null, problemKey: 'app:nwp-id:vmnwp02-id:10' })
    ).toEqual({ nodeKey: null, problemKey: null });
  });
});
