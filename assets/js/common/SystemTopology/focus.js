// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

export const NO_FOCUS = Object.freeze({ nodeKey: null, problemKey: null });
export const DATABASE_HOME = Object.freeze({
  nodeKey: 'tier:db',
  problemKey: null,
});
export const HOSTS_NODE = Object.freeze({ key: 'hosts', kind: 'hosts' });

const PIECE_PREFIX = 'piece:';

export const nodeOf = (system, nodeKey) => {
  if (!nodeKey) return null;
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
    case 'piece': {
      const { hostIDs } = node.target;
      const instanceKeys = Object.values(system.nodes)
        .filter(
          ({ instance }) => instance && hostIDs.includes(instance.host_id)
        )
        .map(({ key }) => key);
      return [
        node.target.key,
        ...hostIDs.map((id) => `host:${id}`),
        ...instanceKeys,
      ];
    }
    default:
      return [node.key];
  }
};

export const levelOf = (node) =>
  node?.kind === 'host' || node?.kind === 'cluster' ? 2 : 1;

export const sameFocus = (a, b) =>
  a.nodeKey === b.nodeKey && a.problemKey === b.problemKey;

export const upFrom = (focus) =>
  focus.nodeKey || focus.problemKey ? NO_FOCUS : focus;
