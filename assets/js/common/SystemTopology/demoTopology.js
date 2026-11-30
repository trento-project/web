// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  clusterFactory,
  clusterResourceFactory,
} from '@lib/test-utils/factories/clusters';
import { databaseInstanceFactory } from '@lib/test-utils/factories/databases';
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

const sapSystem = (sid, databaseSid, tag) =>
  sapSystemFactory.build({
    id: `${sid.toLowerCase()}-id`,
    sid,
    database_id: `${databaseSid.toLowerCase()}-id`,
    database_sid: databaseSid,
    tags: [{ value: tag, resource_id: `${sid.toLowerCase()}-id` }],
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
  resource(`rsc_sap_${sid}_ASCS${ascs}`, 'ocf::heartbeat:SAPInstance', node1),
  resource(`rsc_ip_${sid}_ERS${ers}`, 'ocf::heartbeat:IPaddr2', node2),
  resource(
    `rsc_sap_${sid}_ERS${ers}`,
    'ocf::heartbeat:SAPInstance',
    node2,
    stoppedErs ? 'Stopped' : 'Started',
    stoppedErs ? { fail_count: 1000000 } : {}
  ),
];

const hanaResources = (sid, node1, node2) => [
  resource('stonith-sbd', 'stonith:external/sbd', node1),
  resource(`rsc_ip_${sid}_HDB00`, 'ocf::heartbeat:IPaddr2', node1),
  resource(`rsc_SAPHana_${sid}_HDB00`, 'ocf::suse:SAPHana', node1, 'Master'),
  resource(`rsc_SAPHana_${sid}_HDB00`, 'ocf::suse:SAPHana', node2, 'Slave'),
];

const cluster = (name, type, health, resources) =>
  clusterFactory.build({
    id: `${name}-id`,
    name,
    type,
    health,
    details: { resources },
  });

// A landscape of seven SAP systems with failing, warning and passing pieces
export const demoTopologyLists = () => ({
  sapSystems: [
    sapSystem('NWP', 'HDP', 'Production'),
    sapSystem('S4P', 'HS4', 'Production'),
    sapSystem('BWP', 'HBW', 'Production'),
    sapSystem('NWQ', 'HDQ', 'Quality'),
    sapSystem('S4Q', 'HDQ', 'Quality'),
    sapSystem('NWD', 'HDD', 'Development'),
    sapSystem('S4D', 'HSD', 'Development'),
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
    host('vmnwp01', { cluster_id: 'nwp_cluster-id' }),
    host('vmnwp02', { cluster_id: 'nwp_cluster-id' }),
    host('vmnwpapp01'),
    host('vmnwpapp02'),
    host('vmhdp01', { cluster_id: 'hana_cluster_hdp-id' }),
    host('vmhdp02', { cluster_id: 'hana_cluster_hdp-id' }),
    host('vms4pcs01', { cluster_id: 's4p_cluster-id' }),
    host('vms4pcs02', { cluster_id: 's4p_cluster-id' }),
    host('vms4papp01'),
    host('vmhs4p01', { cluster_id: 'hana_cluster_hs4-id' }),
    host('vmhs4p02', { cluster_id: 'hana_cluster_hs4-id' }),
    host('vmbwpapp01'),
    host('vmhbwp01', {
      cluster_id: 'hana_cluster_hbw-id',
      health: 'warning',
      saptune_status: { tuning_state: 'not compliant' },
    }),
    host('vmhbwp02', { cluster_id: 'hana_cluster_hbw-id' }),
    host('vmnwqcs01', { cluster_id: 'nwq_cluster-id' }),
    host('vmnwqcs02', { cluster_id: 'nwq_cluster-id' }),
    host('vmnwqapp01'),
    host('vmhdq01', { cluster_id: 'hana_cluster_hdq-id' }),
    host('vmhdq02', { cluster_id: 'hana_cluster_hdq-id' }),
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
      ascsErsResources('NWP', '00', '10', 'vmnwp01', 'vmnwp02', true)
    ),
    cluster(
      'hana_cluster_hdp',
      'hana_scale_up',
      'passing',
      hanaResources('HDP', 'vmhdp01', 'vmhdp02')
    ),
    cluster(
      's4p_cluster',
      'ascs_ers',
      'passing',
      ascsErsResources('S4P', '01', '11', 'vms4pcs01', 'vms4pcs02')
    ),
    cluster(
      'hana_cluster_hs4',
      'hana_scale_up',
      'passing',
      hanaResources('HS4', 'vmhs4p01', 'vmhs4p02')
    ),
    cluster(
      'hana_cluster_hbw',
      'hana_scale_up',
      'passing',
      hanaResources('HBW', 'vmhbwp01', 'vmhbwp02')
    ),
    cluster(
      'nwq_cluster',
      'ascs_ers',
      'passing',
      ascsErsResources('NWQ', '00', '10', 'vmnwqcs01', 'vmnwqcs02')
    ),
    cluster(
      'hana_cluster_hdq',
      'hana_scale_up',
      'warning',
      hanaResources('HDQ', 'vmhdq01', 'vmhdq02')
    ),
  ],
});
