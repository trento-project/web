// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export const selectedHost = {
  agentId: '9cd46919-5f19-59aa-993e-cf3736c71053',
  agentVersion: '3.2.0',
  hostName: 'vmhdbprd01',
  health: 'passing',
  clusterName: 'hana_cluster_3',
  clusterId: 'f39424aa-3dc0-5810-b6c9-b4327c7ea64e',
  ipAddresses: '172.31.0.30/24, 10.80.1.11/24, 10.80.1.13/24',
  arch: 'x86_64',
  azureCloudDetails: {
    provider: 'Azure',
    vmName: 'vmhdbprd01',
    resourceGroup: 'resourceGroupName',
    location: 'westeurope',
    vmSize: 'Standard_E4s_v3',
    dataDiskNumber: '7',
    offer: 'sles-sap-15-sp3-byos',
    sku: 'gen2',
  },
  awsCloudDetails: {
    provider: 'AWS',
    instanceId: 'i-12345',
    accountId: '123456',
    region: 'eu-west-1 (eu-west-1a)',
    instanceType: 't3.micro',
    dataDiskNumber: '1',
    amiId: 'ami-12345',
    vpcId: 'vpc-12345',
  },
  gcpCloudDetails: {
    provider: 'GCP',
    diskNumber: 4,
    machineType: 'n1-highmem-8',
    instanceName: 'vmhana01',
    projectId: '123456',
    image: 'sles-15-sp1-sap-byos-v20220126',
    zone: 'europe-west1-b',
    network: 'network',
  },
  kvmCloudDetails: {
    provider: 'KVM',
  },
  nutanixCloudDetails: {
    provider: 'Nutanix',
  },
  vmwareCloudDetails: {
    provider: 'VMware',
  },
  sapInstance: {
    status: '',
    sid: 'HDP',
    type: 'Database',
    features: ['HDB', 'HDB_WORKER'],
    instanceNumber: '10',
  },
  slesSubscriptions: [
    {
      id: 'SLES_SAP',
      arch: 'x86_64',
      version: '15.3',
      type: 'internal',
      status: 'Registered',
      subscriptionStatus: 'ACTIVE',
      startsAt: '18 Oct 2021, 06:23:46',
      expiresAt: '18 Oct 2026, 06:23:46',
    },
    {
      id: 'sle-module-server-applications',
      arch: 'x86_64',
      version: '15.3',
      type: '',
      status: 'Registered',
      subscriptionStatus: '',
      startsAt: '',
      expiresAt: '',
    },
  ],
};

export const attachedSapInstance = {
  id: '70c9db22-3cda-579c-8ede-8871a4472b33',
};
