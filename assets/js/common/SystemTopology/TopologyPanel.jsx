// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React, { createContext, use, useMemo } from 'react';
import { Link, useLocation } from 'react-router';
import classNames from 'classnames';
import { getClusterTypeLabel } from '@lib/model/clusters';

import { HtmlGlyph } from './Glyph';
import { hostFacets } from './facets';
import { nodeOf, problemOf, upFrom } from './focus';
import {
  HEALTH_LABELS,
  detailsLink,
  fixHint,
  hostIssue,
  listSids,
  neighbourSub,
  nodeLabel,
  pieceDescription,
  pieceDetail,
  pieceTitle,
  stoppedResources,
  whereStopped,
} from './labels';

const PanelContext = createContext({
  here: null,
  focusOn: () => {},
  preview: () => {},
});

const nodeFocus = (nodeKey) => ({ nodeKey, problemKey: null });
const problemFocus = (problemKey) => ({ nodeKey: null, problemKey });

const useShownLink = (link) => {
  const { here } = use(PanelContext);
  return link && link.to !== here ? link : null;
};

function Section({ title, className, children }) {
  return (
    <div
      className={classNames(
        'px-5 py-4 border-b border-gray-200 last:border-b-0',
        className
      )}
    >
      {title && (
        <h3 className="text-sm font-bold text-gray-600 mb-2">{title}</h3>
      )}
      {children}
    </div>
  );
}

const ROW =
  'flex gap-2.5 items-start px-2 py-1.5 -mx-2 rounded-md text-sm leading-snug';

function Row({ target, to, health, title, sub, label, children }) {
  const { here, focusOn, preview } = use(PanelContext);
  const content = (
    <>
      {health ? (
        <HtmlGlyph health={health} className="w-4 h-4 mt-0.5" />
      ) : (
        <span className="w-4 h-4 mt-0.5 flex-none rounded-full border border-dashed border-gray-300" />
      )}
      <span className="flex-1 min-w-0">
        <span className={health ? 'font-semibold' : 'text-gray-400'}>
          {title}
        </span>
        {sub && <span className="block text-xs text-gray-500">{sub}</span>}
        {children}
      </span>
    </>
  );

  if (target) {
    return (
      <button
        type="button"
        aria-label={label}
        className={`${ROW} w-[calc(100%+1rem)] text-left hover:bg-gray-50`}
        onClick={() => focusOn(target)}
        onMouseEnter={() => preview(target)}
        onFocus={() => preview(target)}
        onBlur={() => preview(null)}
      >
        {content}
      </button>
    );
  }
  if (to && to !== here) {
    return (
      <Link to={to} aria-label={label} className={`${ROW} hover:bg-gray-50`}>
        {content}
      </Link>
    );
  }
  return <div className={ROW}>{content}</div>;
}

function Header({ health, title, sub, state }) {
  return (
    <Section>
      <div className="flex gap-3 items-start">
        <HtmlGlyph health={health} className="w-6 h-6 mt-0.5" />
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold leading-tight">{title}</h2>
          {sub && <p className="text-sm text-gray-500 leading-snug">{sub}</p>}
        </div>
        {state && (
          <span className="text-xs font-bold text-gray-600 whitespace-nowrap pt-1">
            {HEALTH_LABELS[state]}
          </span>
        )}
      </div>
    </Section>
  );
}

function Chips({ systems }) {
  return (
    <span className="flex flex-wrap gap-1 mt-1" aria-hidden="true">
      {systems.map(({ id, sid }) => (
        <span
          key={id}
          className="text-xs font-bold text-gray-600 bg-gray-100 border border-gray-200 rounded px-1.5"
        >
          {sid}
        </span>
      ))}
    </span>
  );
}

function ProblemRow({ problem }) {
  return (
    <Row
      target={problemFocus(problem.key)}
      health={problem.health}
      title={pieceTitle(problem.node)}
      sub={pieceDescription(problem.node)}
      label={`${pieceTitle(problem.node)}, ${problem.health}, hits ${listSids(problem.hits)}`}
    >
      <Chips systems={problem.hits} />
    </Row>
  );
}

function DetailsLink({ link }) {
  return (
    <Link
      to={link.to}
      className="inline-block text-sm font-bold text-white bg-jungle-green-500 hover:opacity-90 rounded-md px-3 py-1.5"
    >
      {link.label}
    </Link>
  );
}

function DetailsSection({ link }) {
  const shown = useShownLink(link);
  return shown ? (
    <Section className="sticky bottom-0 -mt-px border-t bg-white">
      <DetailsLink link={shown} />
    </Section>
  ) : null;
}

const chainFor = (system, key) => {
  const node = system.nodes[key];
  if (node.kind === 'app' || node.kind === 'db')
    return [node, system.nodes[`tier:${node.tier}`]].filter(Boolean);
  if (node.kind === 'host')
    return [
      node,
      ...Object.values(system.nodes).filter(
        ({ instance }) => instance?.host_id === node.host.id
      ),
    ];
  return [node];
};

function ProblemPanel({ problem, system, topologies }) {
  const { node, hits } = problem;
  const hint = fixHint(node);
  const details = useShownLink(detailsLink(node));
  return (
    <>
      <Section>
        <div className="flex gap-3 items-start">
          <HtmlGlyph health={problem.health} className="w-6 h-6 mt-0.5" />
          <div>
            <h2 className="text-xl font-bold leading-tight">
              {pieceTitle(node)}
            </h2>
            <p className="text-sm text-gray-500">{pieceDescription(node)}</p>
          </div>
        </div>
      </Section>
      <Section>
        <p className="text-sm leading-relaxed">{pieceDetail(node, hits)}</p>
      </Section>
      <Section title="How to fix">
        <p className="text-sm text-gray-600 mb-1.5">{hint.text}</p>
        {hint.command && (
          <code className="block font-mono text-xs bg-pine-green text-jungle-green-100 rounded-md px-2.5 py-2 break-all">
            {hint.command}
          </code>
        )}
        {details && (
          <div className="mt-3">
            <DetailsLink link={details} />
          </div>
        )}
      </Section>
      <Section title="SAP systems hit">
        {hits.map(({ id, sid }) => {
          const { health } = topologies.byID[id];
          const title = `${sid} ${HEALTH_LABELS[health].toLowerCase()}`;
          return id === system.id ? (
            <Row
              key={id}
              target={nodeFocus(problem.key)}
              health={health}
              title={title}
              sub="Zoom to the piece"
            />
          ) : (
            <Row
              key={id}
              to={`/sap_systems/${id}`}
              health={health}
              title={title}
              sub="Open SAP system details"
            />
          );
        })}
      </Section>
      <Section title={`How it reaches ${system.sid}`}>
        {chainFor(system, problem.key).map((step) => (
          <Row
            key={step.key}
            target={nodeFocus(step.key)}
            health={step.health}
            title={
              step.kind === 'tier' ? nodeLabel(step, system) : pieceTitle(step)
            }
            sub={step.kind === 'tier' ? 'Tier' : pieceDescription(step)}
          />
        ))}
        <Row
          health={system.health}
          title={system.sid}
          sub={HEALTH_LABELS[system.health]}
        />
      </Section>
    </>
  );
}

const problemsOf = (topologies, keys) =>
  topologies.problems.filter(({ key }) => keys.includes(key));

function SystemPanel({ system, topologies }) {
  const clusterOf = (tier) =>
    Object.values(system.nodes).find(
      ({ kind, tiers }) => kind === 'cluster' && tiers.includes(tier)
    );
  const hosts = Object.values(system.nodes).filter(
    ({ kind }) => kind === 'host'
  );
  const badHosts = hosts.filter(({ health }) => health !== 'passing');
  const appCluster = clusterOf('app');
  const dbCluster = clusterOf('db');
  const appInstances = Object.values(system.nodes).filter(
    ({ kind }) => kind === 'app'
  );

  const pieces = [
    system.nodes['tier:app'] && {
      title: 'Application instances',
      health: system.pieces.app,
      sub: `${appInstances.filter(({ health }) => health === 'passing').length} of ${appInstances.length} passing`,
      key: 'tier:app',
    },
    appCluster
      ? {
          title: 'Application cluster',
          health: system.pieces.appCluster,
          sub: appCluster.cluster.name,
          key: `piece:${appCluster.key}`,
        }
      : { title: 'Application cluster', sub: 'Not clustered' },
    system.nodes['tier:db'] && {
      title: `Database ${system.databaseSid || ''}`.trim(),
      health: system.pieces.db,
      sub: system.sharedWith.length
        ? `Shared with ${listSids(system.sharedWith)}`
        : 'HANA',
      key: 'tier:db',
    },
    dbCluster
      ? {
          title: 'Database cluster',
          health: system.pieces.dbCluster,
          sub: dbCluster.cluster.name,
          key: `piece:${dbCluster.key}`,
        }
      : { title: 'Database cluster', sub: 'Not clustered' },
    hosts.length > 0 && {
      title: 'Hosts',
      health: system.pieces.hosts,
      sub: badHosts.length
        ? `${badHosts.length} of ${hosts.length} need attention`
        : `${hosts.length} hosts passing`,
      key: 'hosts',
    },
  ].filter(Boolean);

  const problems = problemsOf(topologies, system.problemKeys);

  return (
    <>
      <Header
        health={system.health}
        title={system.sid}
        sub={[system.tags[0]?.value, `${hosts.length} hosts`]
          .filter(Boolean)
          .join(', ')}
        state={system.health}
      />
      {problems.length > 0 && (
        <Section title="To fix">
          {problems.map((problem) => (
            <ProblemRow key={problem.key} problem={problem} />
          ))}
        </Section>
      )}
      <Section title="Pieces">
        {pieces.map((piece) => (
          <Row
            key={piece.title}
            target={piece.key ? nodeFocus(piece.key) : null}
            health={piece.health}
            title={piece.title}
            sub={piece.sub}
          />
        ))}
      </Section>
      <DetailsSection
        link={{
          to: `/sap_systems/${system.id}`,
          label: 'Open SAP system details',
        }}
      />
    </>
  );
}

function CauseOf({ topologies, system, nodeKey }) {
  const problem = problemOf(topologies, system, nodeKey);
  return problem ? (
    <Section title="Probable cause of">
      <ProblemRow problem={problem} />
    </Section>
  ) : null;
}

function HostPanel({ system, node, topologies }) {
  const runs = Object.values(system.nodes).filter(
    ({ instance }) => instance?.host_id === node.host.id
  );
  const cluster = Object.values(system.nodes).find(
    ({ kind, hostIDs }) => kind === 'cluster' && hostIDs.includes(node.host.id)
  );
  return (
    <>
      <Header
        health={node.health}
        title={node.host.hostname}
        sub={hostIssue(node)}
        state={node.health}
      />
      <CauseOf topologies={topologies} system={system} nodeKey={node.key} />
      <Section title="Facets">
        {hostFacets(node).map((facet) => (
          <Row
            key={facet.label}
            health={facet.health}
            title={facet.label}
            sub={facet.text}
          />
        ))}
      </Section>
      <Section title="Runs">
        {runs.map((instanceNode) => (
          <Row
            key={instanceNode.key}
            target={nodeFocus(instanceNode.key)}
            health={instanceNode.health}
            title={`${nodeLabel(instanceNode, system)} of ${instanceNode.instance.sid}`}
            sub={`Status ${(instanceNode.instance.status || '').toUpperCase()}`}
          />
        ))}
      </Section>
      {cluster && (
        <Section title="Cluster">
          <Row
            target={nodeFocus(cluster.key)}
            health={cluster.health}
            title={cluster.cluster.name}
            sub={`${getClusterTypeLabel(cluster.cluster.type)}, node ${node.host.cluster_host_status || 'state unknown'}`}
          />
        </Section>
      )}
      <DetailsSection link={detailsLink(node)} />
    </>
  );
}

function ClusterPanel({ system, node, topologies, health = node.health }) {
  const stopped = stoppedResources(node.cluster);
  const resources = node.cluster.details?.resources || [];
  const protects = system.mode === 'cluster' ? system.band : null;
  return (
    <>
      <Header
        health={health}
        title={node.cluster.name}
        sub={`${getClusterTypeLabel(node.cluster.type)} cluster`}
        state={health}
      />
      <CauseOf topologies={topologies} system={system} nodeKey={node.key} />
      {protects && (
        <Section title={protects.title}>
          {protects.boxes.map((box) => (
            <Row
              key={box.id}
              to={box.to}
              health={box.health}
              title={box.sid}
              sub={box.sub}
            />
          ))}
        </Section>
      )}
      <Section>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-gray-500">Nodes</dt>
          <dd>
            {node.hostIDs
              .map((id) => system.nodes[`host:${id}`].host.hostname)
              .join(', ')}
          </dd>
          <dt className="text-gray-500">Resources</dt>
          <dd>{`${resources.length}, ${stopped.length ? `${stopped.length} stopped` : 'none stopped'}`}</dd>
        </dl>
      </Section>
      {stopped.length > 0 && (
        <Section title="Stopped resources">
          {stopped.map((resource) => (
            <Row
              key={`${resource.id}-${resource.node}`}
              health="critical"
              title={resource.id}
              sub={`Stopped ${whereStopped(resource)}`}
            />
          ))}
        </Section>
      )}
      <Section title="Nodes">
        {node.hostIDs.map((id) => {
          const member = system.nodes[`host:${id}`];
          return (
            <Row
              key={id}
              target={nodeFocus(member.key)}
              health={member.health}
              title={member.host.hostname}
              sub={hostIssue(member)}
            />
          );
        })}
      </Section>
      <DetailsSection link={detailsLink(node)} />
    </>
  );
}

function InstancePanel({ system, node, topologies }) {
  const host = system.nodes[`host:${node.instance.host_id}`];
  return (
    <>
      <Header
        health={node.health}
        title={nodeLabel(node, system)}
        sub={`${node.kind === 'app' ? 'Application' : 'HANA'} instance of ${node.instance.sid}`}
        state={node.health}
      />
      <CauseOf topologies={topologies} system={system} nodeKey={node.key} />
      <Section>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-gray-500">Status</dt>
          <dd>{(node.instance.status || '').toUpperCase()}</dd>
          <dt className="text-gray-500">Features</dt>
          <dd>{(node.instance.features || '').split('|').join(', ')}</dd>
          {node.instance.system_replication && (
            <>
              <dt className="text-gray-500">Replication</dt>
              <dd>
                {[
                  node.instance.system_replication,
                  node.instance.system_replication_site,
                  node.instance.system_replication_status,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </dd>
            </>
          )}
        </dl>
      </Section>
      {host && (
        <Section title="Runs on">
          <Row
            target={nodeFocus(host.key)}
            health={host.health}
            title={host.host.hostname}
            sub={hostIssue(host)}
          />
        </Section>
      )}
      <DetailsSection link={detailsLink(node)} />
    </>
  );
}

function HostsPanel({ system }) {
  const hosts = Object.values(system.nodes).filter(
    ({ kind }) => kind === 'host'
  );
  return (
    <>
      <Header
        health={system.pieces.hosts}
        title={`Hosts of ${system.sid}`}
        sub={`${hosts.length} host${hosts.length === 1 ? '' : 's'}`}
        state={system.pieces.hosts}
      />
      <Section>
        {hosts.map((host) => (
          <Row
            key={host.key}
            target={nodeFocus(host.key)}
            health={host.health}
            title={host.host.hostname}
            sub={hostIssue(host)}
          />
        ))}
      </Section>
    </>
  );
}

function TierPanel({ system, node, topologies }) {
  const instances = Object.values(system.nodes).filter(
    ({ kind }) => kind === node.tier
  );
  const databaseView = system.mode === 'database';
  const users = databaseView
    ? system.band?.boxes || []
    : [system, ...system.sharedWith];
  let sub = `Used by ${listSids(users)}`;
  if (node.tier === 'app') sub = `Instances of ${system.sid}`;
  else if (users.length === 0) sub = 'Used by no SAP system';
  return (
    <>
      <Header
        health={node.health}
        title={nodeLabel(node, system)}
        sub={sub}
        state={node.health}
      />
      {databaseView && users.length > 0 && (
        <Section title="SAP systems">
          {users.map((user) => (
            <Row
              key={user.id}
              to={`/sap_systems/${user.id}`}
              health={user.health}
              title={user.sid}
              sub={neighbourSub(user)}
            />
          ))}
        </Section>
      )}
      {!databaseView && node.tier === 'db' && system.sharedWith.length > 0 && (
        <Section title="Shared with">
          {system.sharedWith.map(({ id, sid }) => (
            <Row
              key={id}
              to={`/sap_systems/${id}`}
              health={topologies.byID[id].health}
              title={sid}
              sub={`Uses database ${system.databaseSid} too`}
            />
          ))}
        </Section>
      )}
      <Section title="Instances">
        {instances.map((instanceNode) => (
          <Row
            key={instanceNode.key}
            target={nodeFocus(instanceNode.key)}
            health={instanceNode.health}
            title={`${nodeLabel(instanceNode, system)} on ${instanceNode.hostname}`}
            sub={`Status ${(instanceNode.instance.status || '').toUpperCase()}`}
          />
        ))}
      </Section>
      {node.tier === 'db' && (
        <DetailsSection
          link={{
            to: `/databases/${system.databaseID}`,
            label: 'Open HANA database details',
          }}
        />
      )}
    </>
  );
}

const PANELS = {
  host: HostPanel,
  cluster: ClusterPanel,
  tier: TierPanel,
  hosts: HostsPanel,
};

function ZoomPath({ system, node, problem, onUp }) {
  const separator = <span className="text-gray-400">/</span>;
  return (
    <nav
      aria-label="Zoom path"
      className="flex items-center gap-2 px-5 pt-4 text-sm"
    >
      <button
        type="button"
        onClick={onUp}
        className="font-bold text-jungle-green-500"
      >
        {system.sid}
      </button>
      {problem && (
        <>
          {separator}
          <b>{pieceTitle(problem.node)}</b>
        </>
      )}
      {node && (
        <>
          {separator}
          <b>{nodeLabel(node, system)}</b>
        </>
      )}
    </nav>
  );
}

function TopologyPanel({ topologies, system, focus, onFocus, onPreview }) {
  const { pathname } = useLocation();
  const context = useMemo(
    () => ({ here: pathname, focusOn: onFocus, preview: onPreview }),
    [pathname, onFocus, onPreview]
  );
  const problem = focus.problemKey
    ? problemOf(topologies, system, focus.problemKey)
    : null;
  const node = nodeOf(system, focus.nodeKey);

  let content;
  if (problem) {
    content = (
      <ProblemPanel problem={problem} system={system} topologies={topologies} />
    );
  } else if (!node && system.mode === 'cluster') {
    content = (
      <ClusterPanel
        system={system}
        node={system.nodes[system.rootKey]}
        topologies={topologies}
        health={system.health}
      />
    );
  } else if (!node && system.mode === 'database') {
    content = (
      <TierPanel
        system={system}
        node={system.nodes['tier:db']}
        topologies={topologies}
      />
    );
  } else if (!node) {
    content = <SystemPanel system={system} topologies={topologies} />;
  } else if (node.kind === 'piece') {
    content = (
      <ClusterPanel
        system={system}
        node={node.target}
        topologies={topologies}
      />
    );
  } else {
    const Panel = PANELS[node.kind] || InstancePanel;
    content = <Panel system={system} node={node} topologies={topologies} />;
  }

  return (
    <PanelContext value={context}>
      <aside
        aria-label={`${system.sid} details`}
        className="relative grow basis-[340px] border-gray-200 bg-white [border-left-width:clamp(0px,(100cqw_-_var(--tn-canvas-basis)_-_340px)*999,1px)] [border-top-width:clamp(0px,(var(--tn-canvas-basis)_+_340px_-_100cqw)*999,1px)] [min-height:clamp(0px,(var(--tn-canvas-basis)_+_340px_-_100cqw)*999,24rem)]"
        onMouseLeave={() => onPreview(null)}
      >
        <div className="absolute inset-0 overflow-y-auto scroll-pb-16">
          {(node || problem) && (
            <ZoomPath
              system={system}
              node={node}
              problem={problem}
              onUp={() => onFocus(upFrom(focus))}
            />
          )}
          {content}
        </div>
      </aside>
    </PanelContext>
  );
}

export default TopologyPanel;
