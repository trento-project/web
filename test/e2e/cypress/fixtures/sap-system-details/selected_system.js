// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export const healthMap = {
  Green: 'fill-jungle-green-500',
  Yellow: 'fill-yellow-500',
  Red: 'fill-red-500',
  Gray: 'fill-gray-500',
};

export const selectedSystem = {
  Id: '89c97509-84b9-5aeb-b635-b8ce2f2129d1',
  Health: 'passing',
  Sid: 'NWD',
  Type: 'ABAP',
  EnsaVersion: 'ENSA1',
  Database: 'HDD',
  DatabaseHealth: 'passing',
  DatabaseTenant: 'HDD',
  Hosts: [
    {
      Status: 'Green',
      Hostname: 'sapnwdas',
      Instance: '00',
      Features: 'MESSAGESERVER|ENQUE',
      HttpPort: '50013',
      HttpsPort: '50014',
      StartPriority: '1',
    },
    {
      Status: 'Green',
      Hostname: 'sapnwdpas',
      Instance: '01',
      Features: 'ABAP|GATEWAY|ICMAN|IGS',
      HttpPort: '50113',
      HttpsPort: '50114',
      StartPriority: '3',
    },
    {
      Status: 'Green',
      Hostname: 'sapnwdaas1',
      Instance: '02',
      Features: 'ABAP|GATEWAY|ICMAN|IGS',
      HttpPort: '50213',
      HttpsPort: '50214',
      StartPriority: '3',
    },
    {
      Status: 'Green',
      Hostname: 'sapnwder',
      Instance: '10',
      Features: 'ENQREP',
      HttpPort: '51013',
      HttpsPort: '51014',
      StartPriority: '0.5',
    },
  ],
};

export const attachedDatabaseInstances = [
  {
    Instance: '10',
    AgentId: '13e8c25c-3180-5a9a-95c8-51ec38e50cfc',
  },
  {
    Instance: '10',
    AgentId: '0a055c90-4cb6-54ce-ac9c-ae3fedaf40d4',
  },
];

export const attachedHosts = [
  {
    Name: 'vmnwdev01',
    AgentId: '7269ee51-5007-5849-aaa7-7c4a98b0c9ce',
    Addresses: ['172.31.0.24', '10.100.1.21', '10.100.1.25'],
    Provider: 'Azure',
    Cluster: 'netweaver_cluster',
    ClusterId: 'cde3b9cb-7921-5bbf-87f3-f3df6a139328',
    Version: '3.2.0',
  },
  {
    Name: 'vmnwdev03',
    AgentId: '9a3ec76a-dd4f-5013-9cf0-5eb4cf89898f',
    Addresses: ['172.31.0.29', '10.100.1.23', '10.100.1.27'],
    Provider: 'Azure',
    Cluster: '',
    ClusterId: '',
    Version: '3.2.0',
  },
  {
    Name: 'vmnwdev04',
    AgentId: '1b0e9297-97dd-55d6-9874-8efde4d84c90',
    Addresses: ['172.31.0.16', '10.100.1.24', '10.100.1.28'],
    Provider: 'Azure',
    Cluster: '',
    ClusterId: '',
    Version: '3.2.0',
  },
  {
    Name: 'vmnwdev02',
    AgentId: 'fb2c6b8a-9915-5969-a6b7-8b5a42de1971',
    Addresses: ['172.31.0.37', '10.100.1.22', '10.100.1.26'],
    Provider: 'Azure',
    Cluster: 'netweaver_cluster',
    ClusterId: 'cde3b9cb-7921-5bbf-87f3-f3df6a139328',
    Version: '3.2.0',
  },
];
