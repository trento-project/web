// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export const NO_FOCUS = Object.freeze({ nodeKey: null, problemKey: null });
export const HOSTS_NODE = Object.freeze({ key: 'hosts', kind: 'hosts' });

const PIECE_PREFIX = 'piece:';

export const nodeOf = (system, nodeKey) => {
  if (!nodeKey || nodeKey === system.rootKey) return null;
  if (nodeKey === HOSTS_NODE.key) return HOSTS_NODE;
  if (nodeKey.startsWith(PIECE_PREFIX)) {
    const target = system.nodes[nodeKey.slice(PIECE_PREFIX.length)];
    return target ? { key: nodeKey, kind: 'piece', target } : null;
  }
  return system.nodes[nodeKey] || null;
};

export const problemOf = (topologies, system, problemKey) =>
  system.problemKeys.includes(problemKey)
    ? topologies.problems.find(({ key }) => key === problemKey) || null
    : null;

const keysOfKind = (system, wanted) =>
  Object.values(system.nodes)
    .filter(({ kind }) => kind === wanted)
    .map(({ key }) => key);

export const spotlightOf = (system, node) => {
  switch (node.kind) {
    case 'hosts':
      return keysOfKind(system, 'host');
    case 'tier':
      return [node.key, ...keysOfKind(system, node.tier)];
    case 'app':
    case 'db':
      return [node.key, `tier:${node.tier}`, `host:${node.instance.host_id}`];
    case 'host':
      return [
        node.key,
        ...Object.values(system.nodes)
          .filter(
            ({ instance, hostKey }) =>
              instance?.host_id === node.host.id || hostKey === node.key
          )
          .map(({ key }) => key),
      ];
    case 'cluster': {
      const { hostIDs } = node;
      const instanceKeys = Object.values(system.nodes)
        .filter(
          ({ instance }) => instance && hostIDs.includes(instance.host_id)
        )
        .map(({ key }) => key);
      return [node.key, ...hostIDs.map((id) => `host:${id}`), ...instanceKeys];
    }
    case 'piece':
      return spotlightOf(system, node.target);
    default:
      return [node.key];
  }
};

export const upFrom = (focus) =>
  focus.nodeKey || focus.problemKey ? NO_FOCUS : focus;
