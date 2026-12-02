// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { isEmpty } from 'lodash';

import { networkClient, post } from '@lib/network';

// The checks and operations engine API is served by the same origin,
// outside of the default network client base url.
const defaultConfig = { baseURL: '' };

export const requestHostOperation = (hostID, operation, params) =>
  post(`/hosts/${hostID}/operations/${operation}`, params);

export const requestClusterOperation = (clusterID, operation, params) =>
  post(`/clusters/${clusterID}/operations/${operation}`, params);

export const requestClusterBulkOperation = (clusterIDs, operation, params) =>
  post(`/clusters/operations/${operation}/bulk`, {
    cluster_ids: clusterIDs,
    ...(!isEmpty(params) && { params }),
  });

export const requestHostBulkOperation = (hostIDs, operation, params) =>
  post(`/hosts/operations/${operation}/bulk`, {
    host_ids: hostIDs,
    ...(!isEmpty(params) && { params }),
  });

export const requestDatabaseBulkOperation = (databaseIDs, operation, params) =>
  post(`/databases/operations/${operation}/bulk`, {
    database_ids: databaseIDs,
    ...(!isEmpty(params) && { params }),
  });

export const requestSapSystemBulkOperation = (
  sapSystemIDs,
  operation,
  params
) =>
  post(`/sap_systems/operations/${operation}/bulk`, {
    sap_system_ids: sapSystemIDs,
    ...(!isEmpty(params) && { params }),
  });

export const requestSapSystemOperation = (sapSystemID, operation, params) =>
  post(`/sap_systems/${sapSystemID}/operations/${operation}`, params);

export const requestSapInstanceOperation = (
  sapSystemID,
  hostID,
  instanceNumber,
  operation,
  params
) =>
  post(
    `/sap_systems/${sapSystemID}/hosts/${hostID}/instances/${instanceNumber}/operations/${operation}`,
    params
  );

export const requestClusterHostOperation = (clusterID, hostID, operation) =>
  post(`/clusters/${clusterID}/hosts/${hostID}/operations/${operation}`);

export const requestDatabaseOperation = (databaseID, operation, params) =>
  post(`/databases/${databaseID}/operations/${operation}`, params);

export const getOperationExecutions = (params) =>
  networkClient.get('/api/v1/operations/executions', {
    ...defaultConfig,
    params,
  });
