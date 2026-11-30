// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export const selectedDatabase = {
  Id: 'd7c720ba-4b56-534f-9f91-182c4fa6d588',
  Health: 'passing',
  Sid: 'HDD',
  Type: 'HANA Database',
  SystemReplication: 'True',
  Sites: [
    {
      Name: 'NBG',
      SystemReplication: 'PRIMARY',
      Tier: '1',
      Status: 'ACTIVE',
      Replicating: null,
      ReplicationMode: null,
      OperationMode: null,
    },
    {
      Name: 'WDF',
      SystemReplication: 'SECONDARY',
      Tier: '2',
      Status: null,
      Replicating: 'NBG',
      ReplicationMode: 'sync',
      OperationMode: 'logreplay',
    },
  ],
  Hosts: [
    {
      Hostname: 'vmhdbdev02',
      Instance: '10',
      Features: 'HDB|HDB_WORKER',
      HttpPort: '51013',
      HttpsPort: '51014',
      StartPriority: '0.3',
      Status: 'Green',
    },
    {
      Hostname: 'vmhdbdev01',
      Instance: '10',
      Features: 'HDB|HDB_WORKER',
      HttpPort: '51013',
      HttpsPort: '51014',
      StartPriority: '0.3',
      Status: 'Green',
    },
  ],
};

export const secondaryStoppedSites = [
  {
    Name: 'NBG',
    SystemReplication: 'PRIMARY',
    Tier: '1',
    Status: 'ERROR',
    Replicating: null,
    ReplicationMode: null,
    OperationMode: null,
  },
  {
    Name: 'WDF',
    SystemReplication: 'SECONDARY',
    Tier: '-',
    Status: null,
    Replicating: '-',
    ReplicationMode: 'sync',
    OperationMode: 'unknown',
  },
];

export const allStoppedSites = [
  {
    Name: 'NBG',
    SystemReplication: 'PRIMARY',
    Tier: '-',
    Status: 'INACTIVE',
    Replicating: null,
    ReplicationMode: null,
    OperationMode: null,
  },
  {
    Name: 'WDF',
    SystemReplication: 'SECONDARY',
    Tier: '-',
    Status: null,
    Replicating: '-',
    ReplicationMode: 'sync',
    OperationMode: 'unknown',
  },
];

export const attachedHosts = [
  {
    Name: 'vmhdbdev02',
    AgentId: '0a055c90-4cb6-54ce-ac9c-ae3fedaf40d4',
    Addresses: ['172.31.0.12', '10.100.1.12'],
    Provider: 'Azure',
    Cluster: 'hana_cluster',
    ClusterId: '8fe0cefc-80f7-56ab-b31e-a89dae704797',
    Version: '3.2.0',
  },
  {
    Name: 'vmhdbdev01',
    AgentId: '13e8c25c-3180-5a9a-95c8-51ec38e50cfc',
    Addresses: ['172.31.0.15', '10.100.1.11', '10.100.1.13'],
    Provider: 'Azure',
    Cluster: 'hana_cluster',
    ClusterId: '8fe0cefc-80f7-56ab-b31e-a89dae704797',
    Version: '3.2.0',
  },
];
