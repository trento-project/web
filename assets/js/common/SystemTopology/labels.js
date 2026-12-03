// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { getClusterTypeLabel } from '@lib/model/clusters';

export const HEALTH_LABELS = {
  passing: 'Passing',
  warning: 'Warning',
  critical: 'Critical',
  unknown: 'Unknown',
};

export const listSids = (systems) => {
  const sids = systems.map(({ sid }) => sid);
  return sids.length > 1
    ? `${sids.slice(0, -1).join(', ')} and ${sids[sids.length - 1]}`
    : sids.join('');
};

export const plural = (count, noun) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

export const neighbourSub = ({ instances, tenant }) =>
  [plural(instances, 'instance'), tenant && `tenant ${tenant}`]
    .filter(Boolean)
    .join(', ');

export const stoppedResources = (cluster) =>
  (cluster?.details?.resources || []).filter(
    ({ role, status }) => role === 'Stopped' || (status && status !== 'Active')
  );

export const failCount = ({ fail_count: count }) => {
  if (count === null || count === undefined) return null;
  return count >= 1000000 ? 'INFINITY' : `${count}`;
};

export const whereStopped = (resource) => {
  const where = resource.node ? `on ${resource.node}` : 'on no node';
  const count = failCount(resource);
  return count ? `${where}, fail count ${count}` : where;
};

export const nodeLabel = (node, system) => {
  switch (node.kind) {
    case 'tier':
      return node.tier === 'app'
        ? 'Application'
        : `Database ${system.databaseSid || ''}`.trim();
    case 'app':
      return `${node.role} ${node.instance.instance_number}`;
    case 'db':
      return `HDB${node.instance.instance_number}`;
    case 'host':
      return node.host.hostname;
    case 'cluster':
      return node.cluster.name;
    case 'hosts':
      return 'Hosts';
    case 'piece':
      return nodeLabel(node.target, system);
    default:
      return '';
  }
};

export const pieceTitle = (node) => {
  switch (node.kind) {
    case 'app':
      return `${node.instance.sid} ${nodeLabel(node)}`;
    case 'db':
      return `${node.instance.sid} ${nodeLabel(node)}`;
    default:
      return nodeLabel(node);
  }
};

export const hostIssue = (node) => {
  const { host } = node;
  if (host.heartbeat === 'critical') return 'Agent heartbeat lost';
  if (host.saptune_status?.tuning_state === 'not compliant')
    return 'saptune not compliant';
  if (host.health === 'passing') return 'All facets passing';
  return `Health ${HEALTH_LABELS[host.health] || 'unknown'}`;
};

export const instanceStatus = ({ status = '' }) => status.toUpperCase();

export const pieceDescription = (node) => {
  switch (node.kind) {
    case 'app':
      return `${node.role} instance, status ${instanceStatus(node.instance)} on ${node.hostname}`;
    case 'db': {
      const role = node.role ? `${node.role} ` : '';
      return `${role}HANA instance, status ${instanceStatus(node.instance)} on ${node.hostname}`;
    }
    case 'host':
      return `Host, ${hostIssue(node).toLowerCase()}`;
    case 'cluster': {
      const stopped = stoppedResources(node.cluster).length;
      const type = getClusterTypeLabel(node.cluster.type);
      return stopped
        ? `${type} cluster, ${stopped} resource${stopped > 1 ? 's' : ''} stopped`
        : `${type} cluster`;
    }
    default:
      return '';
  }
};

export const pieceDetail = (node, hits) => {
  const others =
    hits.length > 1 ? ` It hits ${listSids(hits)} at the same time.` : '';
  switch (node.kind) {
    case 'app':
      return `SAP control reports ${instanceStatus(node.instance)} for this ${node.role} instance.${others}`;
    case 'db':
      return node.instance.system_replication_status === 'ERROR'
        ? `The ${node.role?.toLowerCase() || 'database'} instance is ${instanceStatus(node.instance)} and system replication reports ERROR.${others}`
        : `SAP control reports ${instanceStatus(node.instance)} for this HANA instance.${others}`;
    case 'host':
      return node.host.heartbeat === 'critical'
        ? `Trento gets no heartbeat from the agent, so nothing on the host is up to date.${others}`
        : `The host health is ${HEALTH_LABELS[node.health].toLowerCase()}.${others}`;
    case 'cluster': {
      const [first] = stoppedResources(node.cluster);
      return first
        ? `Resource ${first.id} is stopped ${whereStopped(first)}.${others}`
        : `The cluster health is ${HEALTH_LABELS[node.health].toLowerCase()}.${others}`;
    }
    default:
      return '';
  }
};

export const fixHint = (node) => {
  switch (node.kind) {
    case 'app':
      return {
        text: `See the processes of the instance on ${node.hostname}:`,
        command: `sapcontrol -nr ${node.instance.instance_number} -function GetProcessList`,
      };
    case 'db':
      return node.instance.system_replication
        ? {
            text: 'Read the system replication state on the primary:',
            command: `su - ${node.instance.sid.toLowerCase()}adm -c "hdbnsutil -sr_state"`,
          }
        : {
            text: `See the processes of the instance on ${node.hostname}:`,
            command: `sapcontrol -nr ${node.instance.instance_number} -function GetProcessList`,
          };
    case 'host':
      if (node.host.heartbeat === 'critical')
        return {
          text: `Check the agent on ${node.host.hostname}:`,
          command: 'systemctl status trento-agent',
        };
      if (node.host.saptune_status?.tuning_state === 'not compliant')
        return {
          text: 'See which values differ:',
          command: 'saptune solution verify',
        };
      return {
        text: 'Open the host details to see the failing checks.',
        command: null,
      };
    case 'cluster': {
      const [first] = stoppedResources(node.cluster);
      return first
        ? {
            text: 'Find why the resource stopped, then clear its fail count:',
            command: `crm resource cleanup ${first.id}`,
          }
        : { text: 'Read the cluster status:', command: 'crm_mon -1r' };
    }
    default:
      return { text: '', command: null };
  }
};

export const detailsLink = (node) => {
  switch (node.kind) {
    case 'app':
      return {
        to: `/sap_systems/${node.instance.sap_system_id}`,
        label: 'Open SAP system details',
      };
    case 'db':
      return {
        to: `/databases/${node.instance.database_id}`,
        label: 'Open HANA database details',
      };
    case 'host':
      return { to: `/hosts/${node.host.id}`, label: 'Open host details' };
    case 'cluster':
      return {
        to: `/clusters/${node.cluster.id}`,
        label: 'Open cluster details',
      };
    default:
      return null;
  }
};

const shortReason = (node) => {
  switch (node.kind) {
    case 'app':
    case 'db':
      return `status ${instanceStatus(node.instance)}`;
    case 'host':
      return hostIssue(node).toLowerCase();
    case 'cluster': {
      const stopped = stoppedResources(node.cluster).length;
      return stopped
        ? `${stopped} resource${stopped > 1 ? 's' : ''} stopped`
        : HEALTH_LABELS[node.health].toLowerCase();
    }
    default:
      return '';
  }
};

export const issueFor = (system, problems) => {
  const own = problems.filter(({ key }) => system.problemKeys.includes(key));
  if (own.length > 0) {
    const [first] = own;
    const more = own.length > 1 ? `, and ${own.length - 1} more` : '';
    return {
      health: first.health,
      text: `${pieceTitle(first.node)}, ${shortReason(first.node)}${more}`,
    };
  }
  if (system.health === 'passing')
    return { health: 'passing', text: 'All pieces passing' };
  return { health: system.health, text: 'Some pieces report unknown health' };
};

const issuesByTopologies = new WeakMap();

export const issuesOf = (topologies) => {
  if (!issuesByTopologies.has(topologies)) {
    issuesByTopologies.set(
      topologies,
      new Map(
        topologies.systems.map((system) => [
          system.id,
          issueFor(system, topologies.problems),
        ])
      )
    );
  }
  return issuesByTopologies.get(topologies);
};
