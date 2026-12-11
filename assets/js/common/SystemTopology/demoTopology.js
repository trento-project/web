// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  clusterFactory,
  clusterResourceFactory,
} from '@lib/test-utils/factories/clusters';
import {
  databaseFactory,
  databaseInstanceFactory,
} from '@lib/test-utils/factories/databases';
import { hostFactory } from '@lib/test-utils/factories/hosts';
import {
  sapSystemFactory,
  sapSystemApplicationInstanceFactory,
} from '@lib/test-utils/factories/sapSystems';

const ASCS = 'MESSAGESERVER|ENQUE';
const ERS = 'ENQREP';
const ABAP = 'ABAP|GATEWAY|ICMAN|IGS';

const host = (hostname, params = {}) =>
  hostFactory.build({
    id: `${hostname}-id`,
    hostname,
    health: 'passing',
    heartbeat: 'passing',
    cluster_id: null,
    saptune_status: { tuning_state: 'compliant' },
    ...params,
  });

const clusterHost = (hostname, clusterID, addresses) =>
  host(hostname, { cluster_id: clusterID, ip_addresses: addresses });

const appInstance = (sid, nr, features, hostname, status = 'green') =>
  sapSystemApplicationInstanceFactory.build({
    sap_system_id: `${sid.toLowerCase()}-id`,
    sid,
    instance_number: nr,
    features,
    host_id: `${hostname}-id`,
    status,
  });

const dbInstance = (sid, hostname, replication = {}, status = 'green') =>
  databaseInstanceFactory.build({
    database_id: `${sid.toLowerCase()}-id`,
    sid,
    instance_number: '00',
    features: 'HDB|HDB_WORKER',
    host_id: `${hostname}-id`,
    status,
    system_replication: '',
    system_replication_status: '',
    system_replication_site: '',
    ...replication,
  });

const primary = (site) => ({
  system_replication: 'Primary',
  system_replication_site: site,
});
const secondary = (site, status = 'ACTIVE') => ({
  system_replication: 'Secondary',
  system_replication_site: site,
  system_replication_status: status,
});

const sapSystem = (sid, databaseSid, tag, health) =>
  sapSystemFactory.build({
    id: `${sid.toLowerCase()}-id`,
    sid,
    health,
    database_id: `${databaseSid.toLowerCase()}-id`,
    database_sid: databaseSid,
    tags: [{ value: tag, resource_id: `${sid.toLowerCase()}-id` }],
  });

const database = (sid, health) => ({
  ...databaseFactory.build({ id: `${sid.toLowerCase()}-id`, health }),
  sid,
  database_instances: [],
});

const resource = (id, type, node, role = 'Started', params = {}) =>
  clusterResourceFactory.build({
    id,
    type,
    node,
    role,
    status: role === 'Stopped' ? 'Stopped' : 'Active',
    fail_count: 0,
    managed: true,
    ...params,
  });

const ascsErsResources = (sid, ascs, ers, node1, node2, stoppedErs) => [
  resource('stonith-sbd', 'stonith:external/sbd', node1),
  resource(`rsc_ip_${sid}_ASCS${ascs}`, 'ocf::heartbeat:IPaddr2', node1),
  resource(`rsc_fs_${sid}_ASCS${ascs}`, 'ocf::heartbeat:Filesystem', node1),
  resource(`rsc_sap_${sid}_ASCS${ascs}`, 'ocf::heartbeat:SAPInstance', node1),
  resource(`rsc_socat_${sid}_ASCS${ascs}`, 'ocf::heartbeat:azure-lb', node1),
  resource(`rsc_ip_${sid}_ERS${ers}`, 'ocf::heartbeat:IPaddr2', node2),
  resource(`rsc_fs_${sid}_ERS${ers}`, 'ocf::heartbeat:Filesystem', node2),
  resource(
    `rsc_sap_${sid}_ERS${ers}`,
    'ocf::heartbeat:SAPInstance',
    node2,
    stoppedErs ? 'Stopped' : 'Started',
    stoppedErs ? { fail_count: 1000000 } : {}
  ),
  resource(`rsc_socat_${sid}_ERS${ers}`, 'ocf::heartbeat:azure-lb', node2),
];

const hanaResources = (sid, node1, node2) => [
  resource('stonith-sbd', 'stonith:external/sbd', node1),
  resource(`rsc_SAPHana_${sid}_HDB00`, 'ocf::suse:SAPHana', node1, 'Master'),
  resource(`rsc_SAPHana_${sid}_HDB00`, 'ocf::suse:SAPHana', node2, 'Slave'),
  resource(
    `rsc_SAPHanaTopology_${sid}_HDB00`,
    'ocf::suse:SAPHanaTopology',
    node1
  ),
  resource(
    `rsc_SAPHanaTopology_${sid}_HDB00`,
    'ocf::suse:SAPHanaTopology',
    node2
  ),
  resource(`rsc_ip_${sid}_HDB00`, 'ocf::heartbeat:IPaddr2', node1),
  resource(`rsc_socat_${sid}_HDB00`, 'ocf::heartbeat:azure-lb', node1),
];

const ascsErsNode = (name, role, virtualIP, filesystem) => ({
  name,
  status: 'Online',
  roles: [role],
  virtual_ips: [virtualIP],
  filesystems: [filesystem],
  attributes: {},
});

const ascsErsSystem = (sid, [ascs, ers], [node1, node2], [vip1, vip2]) => ({
  sid,
  distributed: true,
  filesystem_resource_based: true,
  nodes: [
    ascsErsNode(node1, 'ascs', vip1, `/usr/sap/${sid}/ASCS${ascs}`),
    ascsErsNode(node2, 'ers', vip2, `/usr/sap/${sid}/ERS${ers}`),
  ],
});

const ascsErsDetails = (sapSystems, resources) => ({
  fencing_type: 'external/sbd',
  maintenance_mode: false,
  sbd_devices: [],
  stopped_resources: [],
  sap_systems: sapSystems,
  resources,
});

const hanaNode = (name, site, hanaStatus, virtualIP) => ({
  name,
  site,
  hana_status: hanaStatus,
  status: 'Online',
  virtual_ip: virtualIP,
  indexserver_actual_role: 'master',
  nameserver_actual_role: 'master',
  is_majority_maker: false,
  attributes: {},
});

const hanaDetails = (
  [node1, node2],
  [site1, site2],
  virtualIP,
  resources,
  syncState = 'SOK'
) => {
  const srHealth = syncState === 'SOK' ? '4' : '1';
  return {
    architecture_type: 'classic',
    hana_scenario: 'performance_optimized',
    fencing_type: 'external/sbd',
    maintenance_mode: false,
    system_replication_mode: 'sync',
    system_replication_operation_mode: 'logreplay',
    secondary_sync_state: syncState,
    sr_health_state: srHealth,
    sites: [
      { name: site1, state: 'Primary', sr_health_state: '4' },
      { name: site2, state: 'Secondary', sr_health_state: srHealth },
    ],
    nodes: [
      hanaNode(node1, site1, 'Primary', virtualIP),
      hanaNode(node2, site2, 'Secondary', null),
    ],
    sbd_devices: [],
    stopped_resources: [],
    resources,
  };
};

const cluster = (name, type, health, details) => ({
  ...clusterFactory.build({
    id: `${name}-id`,
    name,
    type,
    health,
    provider: 'azure',
    sap_instances: [],
  }),
  details,
});

// A landscape of seven SAP systems with failing, warning and passing pieces
export const demoTopologyLists = () => ({
  sapSystems: [
    sapSystem('NWP', 'HDP', 'Production', 'critical'),
    sapSystem('S4P', 'HS4', 'Production', 'passing'),
    sapSystem('BWP', 'HBW', 'Production', 'warning'),
    sapSystem('NWQ', 'HDQ', 'Quality', 'warning'),
    sapSystem('S4Q', 'HDQ', 'Quality', 'warning'),
    sapSystem('NWD', 'HDD', 'Development', 'passing'),
    sapSystem('S4D', 'HSD', 'Development', 'critical'),
  ],
  databases: [
    database('HDP', 'passing'),
    database('HS4', 'passing'),
    database('HBW', 'passing'),
    database('HDQ', 'warning'),
    database('HDD', 'passing'),
    database('HSD', 'unknown'),
  ],
  applicationInstances: [
    appInstance('NWP', '00', ASCS, 'vmnwp01'),
    appInstance('NWP', '10', ERS, 'vmnwp02', 'red'),
    appInstance('NWP', '01', ABAP, 'vmnwpapp01'),
    appInstance('NWP', '02', ABAP, 'vmnwpapp02'),
    appInstance('S4P', '01', ASCS, 'vms4pcs01'),
    appInstance('S4P', '11', ERS, 'vms4pcs02'),
    appInstance('S4P', '00', ABAP, 'vms4papp01'),
    appInstance('BWP', '00', ASCS, 'vmbwpapp01'),
    appInstance('BWP', '01', ABAP, 'vmbwpapp01'),
    appInstance('NWQ', '00', ASCS, 'vmnwqcs01'),
    appInstance('NWQ', '10', ERS, 'vmnwqcs02'),
    appInstance('NWQ', '01', ABAP, 'vmnwqapp01'),
    appInstance('S4Q', '01', ASCS, 'vms4qapp01'),
    appInstance('S4Q', '00', ABAP, 'vms4qapp01'),
    appInstance('NWD', '00', ASCS, 'vmnwd01'),
    appInstance('NWD', '01', ABAP, 'vmnwd01'),
    appInstance('S4D', '01', ASCS, 'vms4d01', 'gray'),
    appInstance('S4D', '00', ABAP, 'vms4d01', 'gray'),
  ],
  databaseInstances: [
    dbInstance('HDP', 'vmhdp01', primary('NBG')),
    dbInstance('HDP', 'vmhdp02', secondary('WDF')),
    dbInstance('HS4', 'vmhs4p01', primary('FRA1')),
    dbInstance('HS4', 'vmhs4p02', secondary('FRA2')),
    dbInstance('HBW', 'vmhbwp01', primary('LAB1')),
    dbInstance('HBW', 'vmhbwp02', secondary('LAB2')),
    dbInstance('HDQ', 'vmhdq01', primary('NBG')),
    dbInstance('HDQ', 'vmhdq02', secondary('WDF', 'ERROR'), 'yellow'),
    dbInstance('HDD', 'vmnwd01'),
    dbInstance('HSD', 'vmhs4d01', {}, 'gray'),
  ],
  hosts: [
    clusterHost('vmnwp01', 'nwp_cluster-id', ['10.80.1.21', '10.80.1.25']),
    clusterHost('vmnwp02', 'nwp_cluster-id', ['10.80.1.22', '10.80.1.26']),
    host('vmnwpapp01'),
    host('vmnwpapp02'),
    clusterHost('vmhdp01', 'hana_cluster_hdp-id', ['10.80.1.11', '10.80.1.13']),
    clusterHost('vmhdp02', 'hana_cluster_hdp-id', ['10.80.1.12']),
    clusterHost('vms4pcs01', 's4p_cluster-id', ['10.80.2.21', '10.80.2.25']),
    clusterHost('vms4pcs02', 's4p_cluster-id', ['10.80.2.22', '10.80.2.26']),
    host('vms4papp01'),
    clusterHost('vmhs4p01', 'hana_cluster_hs4-id', [
      '10.80.2.11',
      '10.80.2.13',
    ]),
    clusterHost('vmhs4p02', 'hana_cluster_hs4-id', ['10.80.2.12']),
    host('vmbwpapp01'),
    host('vmhbwp01', {
      cluster_id: 'hana_cluster_hbw-id',
      ip_addresses: ['10.80.3.11', '10.80.3.13'],
      health: 'warning',
      saptune_status: { tuning_state: 'not compliant' },
    }),
    clusterHost('vmhbwp02', 'hana_cluster_hbw-id', ['10.80.3.12']),
    clusterHost('vmnwqcs01', 'nwq_cluster-id', ['10.80.4.21', '10.80.4.25']),
    clusterHost('vmnwqcs02', 'nwq_cluster-id', ['10.80.4.22', '10.80.4.26']),
    host('vmnwqapp01'),
    clusterHost('vmhdq01', 'hana_cluster_hdq-id', ['10.80.4.11', '10.80.4.13']),
    clusterHost('vmhdq02', 'hana_cluster_hdq-id', ['10.80.4.12']),
    host('vms4qapp01'),
    host('vmnwd01'),
    host('vms4d01', { health: 'critical', heartbeat: 'critical' }),
    host('vmhs4d01', { health: 'critical', heartbeat: 'critical' }),
  ],
  clusters: [
    cluster(
      'nwp_cluster',
      'ascs_ers',
      'critical',
      ascsErsDetails(
        [
          ascsErsSystem(
            'NWP',
            ['00', '10'],
            ['vmnwp01', 'vmnwp02'],
            ['10.80.1.25', '10.80.1.26']
          ),
        ],
        ascsErsResources('NWP', '00', '10', 'vmnwp01', 'vmnwp02', true)
      )
    ),
    cluster(
      'hana_cluster_hdp',
      'hana_scale_up',
      'passing',
      hanaDetails(
        ['vmhdp01', 'vmhdp02'],
        ['NBG', 'WDF'],
        '10.80.1.13',
        hanaResources('HDP', 'vmhdp01', 'vmhdp02')
      )
    ),
    cluster(
      's4p_cluster',
      'ascs_ers',
      'passing',
      ascsErsDetails(
        [
          ascsErsSystem(
            'S4P',
            ['01', '11'],
            ['vms4pcs01', 'vms4pcs02'],
            ['10.80.2.25', '10.80.2.26']
          ),
        ],
        ascsErsResources('S4P', '01', '11', 'vms4pcs01', 'vms4pcs02')
      )
    ),
    cluster(
      'hana_cluster_hs4',
      'hana_scale_up',
      'passing',
      hanaDetails(
        ['vmhs4p01', 'vmhs4p02'],
        ['FRA1', 'FRA2'],
        '10.80.2.13',
        hanaResources('HS4', 'vmhs4p01', 'vmhs4p02')
      )
    ),
    cluster(
      'hana_cluster_hbw',
      'hana_scale_up',
      'passing',
      hanaDetails(
        ['vmhbwp01', 'vmhbwp02'],
        ['LAB1', 'LAB2'],
        '10.80.3.13',
        hanaResources('HBW', 'vmhbwp01', 'vmhbwp02')
      )
    ),
    cluster(
      'nwq_cluster',
      'ascs_ers',
      'passing',
      ascsErsDetails(
        [
          ascsErsSystem(
            'NWQ',
            ['00', '10'],
            ['vmnwqcs01', 'vmnwqcs02'],
            ['10.80.4.25', '10.80.4.26']
          ),
        ],
        ascsErsResources('NWQ', '00', '10', 'vmnwqcs01', 'vmnwqcs02')
      )
    ),
    cluster(
      'hana_cluster_hdq',
      'hana_scale_up',
      'warning',
      hanaDetails(
        ['vmhdq01', 'vmhdq02'],
        ['NBG', 'WDF'],
        '10.80.4.13',
        hanaResources('HDQ', 'vmhdq01', 'vmhdq02'),
        'SFAIL'
      )
    ),
  ],
});

const MOVED_TO_NWP_CLUSTER = {
  '00': { hostname: 'vmnwp02', nr: '20', address: '10.80.1.27' },
  10: { hostname: 'vmnwp01', nr: '30', address: '10.80.1.28' },
};

// The NWP cluster holding the ASCS and ERS of NWQ too, as a multi-SID cluster
export const demoMultiSidLists = () => {
  const lists = demoTopologyLists();
  const nwqResources = ascsErsResources(
    'NWQ',
    '20',
    '30',
    'vmnwp02',
    'vmnwp01'
  ).filter(({ type }) => !type.startsWith('stonith'));
  const movedTo = (instance) =>
    instance.sid === 'NWQ' && MOVED_TO_NWP_CLUSTER[instance.instance_number];
  const extraAddress = (hostname) =>
    Object.values(MOVED_TO_NWP_CLUSTER).find(
      (moved) => moved.hostname === hostname
    )?.address;

  return {
    ...lists,
    applicationInstances: lists.applicationInstances.map((instance) => {
      const moved = movedTo(instance);
      return moved
        ? {
            ...instance,
            host_id: `${moved.hostname}-id`,
            instance_number: moved.nr,
          }
        : instance;
    }),
    hosts: lists.hosts
      .filter(({ cluster_id: id }) => id !== 'nwq_cluster-id')
      .map((each) =>
        extraAddress(each.hostname)
          ? {
              ...each,
              ip_addresses: [...each.ip_addresses, extraAddress(each.hostname)],
            }
          : each
      ),
    clusters: lists.clusters
      .filter(({ id }) => id !== 'nwq_cluster-id')
      .map((each) =>
        each.id === 'nwp_cluster-id'
          ? {
              ...each,
              details: ascsErsDetails(
                [
                  ...each.details.sap_systems,
                  ascsErsSystem(
                    'NWQ',
                    ['20', '30'],
                    ['vmnwp02', 'vmnwp01'],
                    ['10.80.1.27', '10.80.1.28']
                  ),
                ],
                [...each.details.resources, ...nwqResources]
              ),
            }
          : each
      ),
  };
};
