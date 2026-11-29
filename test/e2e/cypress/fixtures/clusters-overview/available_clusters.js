// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export const availableClusters = [
  {
    id: '93fda048-73d2-54fd-83b4-852fd6cc85ef',
    name: 'drbd_cluster',
    sid: '',
    type: 'Unknown',
  },
  {
    id: '30203162-b7e1-52b9-8b80-4b1f1b15955f',
    name: 'drbd_cluster',
    sid: '',
    type: 'Unknown',
  },
  {
    id: '145ef1c9-cae2-530e-a5ad-9484e05dd1e3',
    name: 'drbd_cluster',
    sid: '',
    type: 'Unknown',
  },
  {
    id: '8fe0cefc-80f7-56ab-b31e-a89dae704797',
    name: 'hana_cluster_1',
    sid: 'HDD',
    type: 'HANA Scale Up',
  },
  {
    id: '04deea03-b0d7-5842-a943-2da89db3ee2f',
    name: 'hana_cluster_2',
    sid: 'HDQ',
    type: 'HANA Scale Up',
  },
  {
    id: 'f39424aa-3dc0-5810-b6c9-b4327c7ea64e',
    name: 'hana_cluster_3',
    sid: 'HDP',
    type: 'HANA Scale Up',
  },
  {
    id: '585ae9a2-9195-5e99-8c79-332dfa229e10',
    name: 'netweaver_cluster',
    sid: 'NWQ',
    type: 'ASCS/ERS',
  },
  {
    id: 'a7965aa4-a74a-59ad-8111-3d263cbf56a0',
    name: 'netweaver_cluster',
    sid: 'NWP',
    type: 'ASCS/ERS',
  },
  {
    id: 'cde3b9cb-7921-5bbf-87f3-f3df6a139328',
    name: 'netweaver_cluster',
    sid: 'NWD',
    type: 'ASCS/ERS',
  },
];

export const healthyClusterScenario = {
  clusterName: 'hana_cluster_2',
  checks: ['156F64'],
  hostIds: [
    '99cf8a3a-48d6-57a4-b302-6e4482227ab6',
    'e0c182db-32ff-55c6-a9eb-2b82dd21bc8b',
  ],
  result: 'passing',
  executionId: '8d840ba1-828f-4cb8-bce0-6e34224fe4f8',
};

export const unhealthyClusterScenario = {
  clusterName: 'hana_cluster_3',
  checks: ['156F64'],
  hostIds: [
    '9cd46919-5f19-59aa-993e-cf3736c71053',
    'b767b3e9-e802-587e-a442-541d093b86b9',
  ],
  result: 'critical',
  executionId: '8d840ba1-828f-4cb8-bce0-6e34224fe4f9',
};
