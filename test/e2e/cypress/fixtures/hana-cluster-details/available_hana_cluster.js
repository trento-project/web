// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export const availableHanaCluster = {
  id: 'f39424aa-3dc0-5810-b6c9-b4327c7ea64e',
  name: 'hana_cluster_3',
  health: 'passing',
  sid: 'HDP',
  systemID: '70c9db22-3cda-579c-8ede-8871a4472b33',
  clusterType: 'HANA Scale Up',
  architectureType: 'Classic',
  provider: 'Azure',
  hanaSystemReplicationMode: 'sync',
  fencingType: 'external/sbd',
  maintenanceMode: false,
  hanaSecondarySyncState: 'SOK',
  sapHanaSRHealthState: 4,
  cibLastWritten: '25 Jan 2022, 15:36:59',
  hanaSystemReplicationOperationMode: 'logreplay',
  hosts: [
    {
      id: '9cd46919-5f19-59aa-993e-cf3736c71053',
    },
    {
      id: 'b767b3e9-e802-587e-a442-541d093b86b9',
    },
  ],
  sites: [
    {
      name: 'NBG',
      state: 'Primary',
      srHealthState: 'fill-jungle-green-500',
      hosts: [
        {
          hostname: 'vmhdbprd01',
          ips: ['10.80.1.11', '10.80.1.13'],
          virtualIps: ['10.80.1.13'],
          role: 'Primary',
          indexserver_actual_role: 'master',
          nameserver_actual_role: 'master',
          status: 'tn-online',
          attributes: [
            {
              attribute: 'hana_hdp_clone_state',
              value: 'PROMOTED',
            },
            {
              attribute: 'hana_hdp_op_mode',
              value: 'logreplay',
            },
            {
              attribute: 'hana_hdp_remoteHost',
              value: 'vmhdbprd02',
            },
            {
              attribute: 'hana_hdp_roles',
              value: '4:P:master1:master:worker:master',
            },
            {
              attribute: 'hana_hdp_site',
              value: 'NBG',
            },
            {
              attribute: 'hana_hdp_srmode',
              value: 'sync',
            },
            {
              attribute: 'hana_hdp_sync_state',
              value: 'PRIM',
            },
            {
              attribute: 'hana_hdp_version',
              value: '2.00.057.00.1629894416',
            },
            {
              attribute: 'hana_hdp_vhost',
              value: 'vmhdbprd01',
            },
            {
              attribute: 'lpa_hdp_lpt',
              value: '1643125019',
            },
            {
              attribute: 'master-rsc_SAPHana_HDP_HDB10',
              value: '150',
            },
          ],
        },
      ],
    },
    {
      name: 'WDF',
      state: 'Secondary',
      srHealthState: 'fill-jungle-green-500',
      hosts: [
        {
          hostname: 'vmhdbprd02',
          ips: ['10.80.1.12'],
          virtualIps: [],
          role: 'Secondary',
          indexserver_actual_role: 'master',
          nameserver_actual_role: 'master',
          status: 'tn-online',
          attributes: [
            {
              attribute: 'hana_hdp_clone_state',
              value: 'DEMOTED',
            },
            {
              attribute: 'hana_hdp_op_mode',
              value: 'logreplay',
            },
            {
              attribute: 'hana_hdp_remoteHost',
              value: 'vmhdbprd01',
            },
            {
              attribute: 'hana_hdp_roles',
              value: '4:S:master1:master:worker:master',
            },
            {
              attribute: 'hana_hdp_site',
              value: 'WDF',
            },
            {
              attribute: 'hana_hdp_srmode',
              value: 'sync',
            },
            {
              attribute: 'hana_hdp_sync_state',
              value: 'SOK',
            },
            {
              attribute: 'hana_hdp_version',
              value: '2.00.057.00.1629894416',
            },
            {
              attribute: 'hana_hdp_vhost',
              value: 'vmhdbprd02',
            },
            {
              attribute: 'lpa_hdp_lpt',
              value: '30',
            },
            {
              attribute: 'master-rsc_SAPHana_HDP_HDB10',
              value: '100',
            },
          ],
        },
      ],
    },
  ],
  resources: [
    {
      id: 'stonith-sbd',
      type: 'stonith:external/sbd',
      role: 'Started',
      status: 'Active',
      managed: 'True',
      failCount: '0',
      node: 'vmhdbprd01',
    },
    {
      id: 'msl_SAPHana_HDP_HDB10',
      type: 'ocf::suse:SAPHana',
      role: '',
      status: '',
      managed: 'True',
      failCount: '',
      node: '',
    },
    {
      id: 'rsc_SAPHana_HDP_HDB10',
      type: 'ocf::suse:SAPHana',
      role: 'Master',
      status: 'Active',
      managed: 'True',
      failCount: '0',
      node: 'vmhdbprd01',
    },
    {
      id: 'rsc_SAPHana_HDP_HDB10',
      type: 'ocf::suse:SAPHana',
      role: 'Slave',
      status: 'Active',
      managed: 'True',
      failCount: '0',
      node: 'vmhdbprd02',
    },
    {
      id: 'cln_SAPHanaTopology_HDP_HDB10',
      type: 'ocf::suse:SAPHanaTopology',
      role: '',
      status: '',
      managed: 'True',
      failCount: '',
      node: '',
    },
    {
      id: 'rsc_SAPHanaTopology_HDP_HDB10',
      type: 'ocf::suse:SAPHanaTopology',
      role: 'Started',
      status: 'Active',
      managed: 'True',
      failCount: '0',
      node: 'vmhdbprd01',
    },
    {
      id: 'rsc_SAPHanaTopology_HDP_HDB10',
      type: 'ocf::suse:SAPHanaTopology',
      role: 'Started',
      status: 'Active',
      managed: 'True',
      failCount: '0',
      node: 'vmhdbprd02',
    },
    {
      id: 'g_ip_HDP_HDB10',
      type: 'Group',
      role: '',
      status: '',
      managed: 'True',
      failCount: '',
      node: '',
    },
    {
      id: 'rsc_ip_HDP_HDB10',
      type: 'ocf::heartbeat:IPaddr2',
      role: 'Started',
      status: 'Active',
      managed: 'True',
      failCount: '0',
      node: 'vmhdbprd01',
    },
    {
      id: 'rsc_socat_HDP_HDB10',
      type: 'ocf::heartbeat:azure-lb',
      role: 'Started',
      status: 'Active',
      managed: 'True',
      failCount: '0',
      node: 'vmhdbprd01',
    },
  ],
  sbd: [
    {
      deviceName:
        '/dev/disk/by-id/scsi-SLIO-ORG_IBLOCK_8d286026-c3a6-4404-90ac-f2549b924e77',
      status: 'Healthy',
    },
    {
      deviceName:
        '/dev/disk/by-id/scsi-SLIO-ORG_IBLOCK_8d286026-c3a6-4404-90ac-f2549b912345',
      status: 'Healthy',
    },
  ],
};

export const availableHanaClusterCostOpt = {
  id: '49aa601b-f4b8-5d1f-a10b-1c9ec375d36d',
  name: 'hana_cost_opt',
  sids: ['HDC', 'QAS'],
  systemID: [
    '80c578ae-b8db-5752-86a9-beb1041366a1',
    '6c72cede-4721-511d-8b28-cf5526dad6e6',
  ],
  clusterType: 'HANA Scale Up Cost Opt.',
  architectureType: 'Classic',
  provider: 'Azure',
  hanaSystemReplicationMode: 'sync',
  fencingType: 'external/sbd',
  maintenanceMode: false,
  hanaSecondarySyncState: 'SOK',
  sapHanaSRHealthState: 4,
  cibLastWritten: '26 Aug 2024, 14:52:19',
  hanaSystemReplicationOperationMode: 'logreplay',
  hosts: [
    {
      id: '2372b24f-3d7a-5d01-9b1a-a2c4c95c53d4',
    },
    {
      id: 'fa7a5602-232b-5389-96a6-f5f5de6ff9a2',
    },
  ],
  sites: [],
  sbd: [],
};

export const availableAngiCluster = {
  id: '1f3619a4-25db-5450-869d-b6e2f1b2ab33',
  name: 'hana_angi',
  sid: 'HN9',
  systemID: '9b36ce52-1659-5bfe-9e20-d3500d7755b4',
  clusterType: 'HANA Scale Up',
  architectureType: 'Angi',
  provider: 'Azure',
  hanaSystemReplicationMode: 'sync',
  fencingType: 'external/sbd',
  maintenanceMode: false,
  hanaSecondarySyncState: 'SOK',
  cibLastWritten: '10 Jun 2024, 13:03:57',
  hanaSystemReplicationOperationMode: 'logreplay',
  hosts: [
    {
      id: '851a4dd3-9693-44c3-a40b-b32d22872e74',
    },
    {
      id: '4b67842f-ccf7-46a4-a344-9e918648b117',
    },
  ],
  sites: [
    {
      name: 'WDF',
      state: 'Primary',
    },
    {
      name: 'ROT',
      state: 'Secondary',
    },
  ],
};
