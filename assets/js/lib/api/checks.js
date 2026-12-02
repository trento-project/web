// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { networkClient } from '@lib/network';

// The checks and operations engine API is served by the same origin,
// outside of the default network client base url.
const defaultConfig = { baseURL: '' };

export const getExecutionResult = (executionID) =>
  networkClient.get(`/api/v2/checks/executions/${executionID}`, defaultConfig);

export const getLastExecutionByGroupID = (groupID) =>
  networkClient.get(
    `/api/v2/checks/groups/${groupID}/executions/last`,
    defaultConfig
  );

export const getCatalog = (env) =>
  networkClient.get(`/api/v3/checks/catalog`, {
    ...defaultConfig,
    params: env,
  });

export const getChecksSelection = (groupID, env) =>
  networkClient.get(`/api/v1/groups/${groupID}/checks`, {
    ...defaultConfig,
    params: env,
  });

export const saveCheckCustomization = (checkID, groupID, customValues) =>
  networkClient.post(
    `/api/v1/groups/${groupID}/checks/${checkID}/customization`,
    { values: customValues },
    defaultConfig
  );

export const resetCheckCustomization = (groupID, checkID) =>
  networkClient.delete(
    `/api/v1/groups/${groupID}/checks/${checkID}/customization`,
    defaultConfig
  );

export const triggerClusterChecksExecution = (clusterID) =>
  networkClient.post(`/clusters/${clusterID}/checks/request_execution`);

export const triggerHostChecksExecution = (hostID) =>
  networkClient.post(`/hosts/${hostID}/checks/request_execution`);
