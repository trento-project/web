// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React, {
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router';
import { ASCS_ERS } from '@lib/model/clusters';

import { hostCardBox } from './Cards';
import ClusterTile from './ClusterTile';
import { buildClusterView } from './clusterView';
import { GlyphDefs, GlyphPrefixContext, HtmlGlyph } from './Glyph';
import SystemTile from './SystemTile';
import TopologyPanel from './TopologyPanel';
import useViewBox from './useViewBox';
import {
  NO_FOCUS,
  levelOf,
  nodeOf,
  problemOf,
  spotlightOf,
  upFrom,
} from './focus';
import {
  HEALTH_LABELS,
  hostIssue,
  issueFor,
  nodeLabel,
  pieceDescription,
  pieceTitle,
} from './labels';
import { buildDatabaseView } from './model';

const MARGIN_X = 12;
const MARGIN_Y = 6;
const MIN_SCALE = 1.4;
const MAX_SCALE = 2;
const SCROLLER_PADDING = 8;
const TOOLTIP_WIDTH = 290;

const systemBox = (system) => ({
  x: -MARGIN_X,
  y: -MARGIN_Y,
  w: system.width + 2 * MARGIN_X,
  h: system.height + 2 * MARGIN_Y,
});

const pad = (box, factor) => ({
  x: box.x - (box.w * (factor - 1)) / 2,
  y: box.y - (box.h * (factor - 1)) / 2,
  w: box.w * factor,
  h: box.h * factor,
});

const viewBoxOf = (system, node) => {
  if (levelOf(node, system) === 1) return systemBox(system);
  if (node.kind === 'host') return pad(hostCardBox(node), 1.3);
  return pad(node, 1.12);
};

const resolveFocus = (topologies, system, focus) => {
  if (focus.problemKey)
    return problemOf(topologies, system, focus.problemKey) ? focus : NO_FOCUS;
  if (focus.nodeKey) return nodeOf(system, focus.nodeKey) ? focus : NO_FOCUS;
  return focus;
};

const viewOf = (topologies, systemID, databaseID, sapSystemIDs, clusterID) => {
  if (clusterID)
    return buildClusterView(
      topologies.lists.clusters.find(({ id }) => id === clusterID),
      topologies
    );
  if (!databaseID) return topologies.byID[systemID];
  const users = sapSystemIDs
    .map((id) => topologies.byID[id])
    .filter((user) => user?.databaseID === databaseID);
  if (users.length === 0) return null;
  const view = buildDatabaseView(users[0], users);
  return view.nodes['tier:db'] ? view : null;
};

const keyOf = (focus) => focus?.nodeKey || focus?.problemKey || null;

const NO_IDS = [];

function Tooltip({ ref }) {
  const [tip, setTip] = useState(null);
  useImperativeHandle(
    ref,
    () => ({ show: setTip, hide: () => setTip(null) }),
    []
  );
  if (!tip) return null;
  return (
    <div
      role="tooltip"
      className="absolute pointer-events-none z-10 bg-pine-green text-white rounded-lg px-3 py-2 text-xs leading-relaxed max-w-[280px]"
      style={{ left: tip.x, top: tip.y }}
    >
      {tip.content}
    </div>
  );
}

const tooltipFor = (system, key) => {
  const node = system.nodes[key];
  if (!node) return null;
  const sub =
    node.kind === 'tier'
      ? `${Object.values(system.nodes).filter(({ kind }) => kind === node.tier).length} instances`
      : pieceDescription(node);
  return (
    <>
      <b className="text-sm">{nodeLabel(node, system)}</b>
      <span className="flex items-center gap-1">
        <HtmlGlyph health={node.health} className="w-3 h-3" />
        {HEALTH_LABELS[node.health]}
      </span>
      <span className="block">
        {node.kind === 'host' ? hostIssue(node) : sub}
      </span>
    </>
  );
};

const neighboursOf = (system, key) => {
  const keys = new Set([key]);
  const edges = system.edges.filter(
    ({ from, to }) => from === key || to === key
  );
  const node = system.nodes[key];
  if (node?.kind === 'cluster') {
    node.hostIDs.forEach((id) => {
      keys.add(`host:${id}`);
      edges.push(...system.edges.filter(({ to }) => to === `host:${id}`));
    });
  }
  edges.forEach(({ from, to }) => {
    keys.add(from);
    keys.add(to);
  });
  return { keys, edgeKeys: new Set(edges.map((edge) => edge.key)) };
};

const LEGEND_HEALTHS = ['passing', 'warning', 'critical'];

function Legend({ system }) {
  const clusterMode = system.mode === 'cluster';
  const target =
    clusterMode && system.cluster.type !== ASCS_ERS ? 'database' : 'SAP system';
  return (
    <ul
      aria-label="Legend"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pb-3 text-xs text-gray-500"
    >
      {LEGEND_HEALTHS.map((health) => (
        <li key={health} className="flex items-center gap-1.5">
          <HtmlGlyph health={health} className="w-3.5 h-3.5" />
          {HEALTH_LABELS[health]}
        </li>
      ))}
      {clusterMode && (
        <li className="flex items-center gap-1.5">
          <b className="font-semibold text-jungle-green-500">Green name</b>{' '}
          opens its page
        </li>
      )}
      <li className="flex items-center gap-1.5">
        <svg width="28" height="8" aria-hidden="true">
          <line className="tn-legend-flow" x1="0" y1="4" x2="28" y2="4" />
        </svg>
        {`Path from a failing piece to its ${target}`}
      </li>
    </ul>
  );
}

function Crumbs({ system, node, problem, onUp }) {
  if (!node && !problem) return null;
  const separator = <span className="text-gray-400">/</span>;
  return (
    <nav
      aria-label="Zoom path"
      className="flex items-center gap-2 px-4 pt-3 text-sm"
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

function SystemTopologyView({
  topologies,
  systemID,
  databaseID = null,
  sapSystemIDs = NO_IDS,
  clusterID = null,
  initialNodeKey = null,
}) {
  const system = useMemo(
    () => viewOf(topologies, systemID, databaseID, sapSystemIDs, clusterID),
    [topologies, systemID, databaseID, sapSystemIDs, clusterID]
  );
  const navigate = useNavigate();
  const glyphPrefix = `tn-g-${useId().replace(/[^\w-]/g, '')}`;
  const [focusState, setFocus] = useState(() => ({
    nodeKey: initialNodeKey,
    problemKey: null,
  }));
  const [preview, setPreview] = useState(null);
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const svgRef = useRef(null);
  const tipRef = useRef(null);
  const highlightedRef = useRef(null);
  const refocusRef = useRef(false);

  const focus = system
    ? resolveFocus(topologies, system, focusState)
    : focusState;
  if (focus !== focusState) setFocus(focus);

  const node = useMemo(
    () => (system ? nodeOf(system, focus.nodeKey) : null),
    [system, focus.nodeKey]
  );
  const problem =
    system && focus.problemKey
      ? problemOf(topologies, system, focus.problemKey)
      : null;
  const level = levelOf(node, system);
  const box = useMemo(
    () => (system ? viewBoxOf(system, node) : null),
    [system, node]
  );
  useViewBox(svgRef, box);

  const go = (next) => {
    if (next === focus) return;
    refocusRef.current = true;
    setPreview(null);
    setFocus(next);
  };

  const moveFocusUp = useEffectEvent(() => go(upFrom(focus)));
  const shown = Boolean(system);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') moveFocusUp();
    };
    root.addEventListener('keydown', onKeyDown);
    return () => root.removeEventListener('keydown', onKeyDown);
  }, [shown]);

  useEffect(() => {
    if (!refocusRef.current) return;
    refocusRef.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) {
      rootRef.current?.focus({ preventScroll: true });
    }
  }, [focusState]);

  if (!system) return null;

  const activate = (element) => {
    const chip = element.closest('[data-goto]');
    if (chip) {
      navigate(chip.getAttribute('data-goto'));
      return;
    }
    if (element.closest('.tn-l2.tn-on')) return;
    const nodeElement = element.closest('[data-key]');
    go(
      nodeElement
        ? { nodeKey: nodeElement.getAttribute('data-key'), problemKey: null }
        : NO_FOCUS
    );
  };

  const clearHighlight = () => {
    const body = highlightedRef.current;
    if (!body) return;
    body.classList.remove('tn-hovering');
    body
      .querySelectorAll('.tn-hl')
      .forEach((element) => element.classList.remove('tn-hl'));
    highlightedRef.current = null;
  };

  const highlight = (key) => {
    const body = svgRef.current.querySelector('.tn-body');
    const { keys, edgeKeys } = neighboursOf(system, key);
    body.classList.add('tn-hovering');
    body.querySelectorAll('[data-key], [data-for]').forEach((element) => {
      const elementKey =
        element.getAttribute('data-key') || element.getAttribute('data-for');
      if (keys.has(elementKey)) element.classList.add('tn-hl');
    });
    body.querySelectorAll('[data-edge]').forEach((element) => {
      if (edgeKeys.has(element.getAttribute('data-edge')))
        element.classList.add('tn-hl');
    });
    highlightedRef.current = body;
  };

  const onMouseMove = (event) => {
    const nodeElement = event.target.closest('[data-key]');
    const key =
      nodeElement && !event.target.closest('.tn-l2')
        ? nodeElement.getAttribute('data-key')
        : null;
    const content = key && tooltipFor(system, key);
    if (content) {
      const bounds = canvasRef.current.getBoundingClientRect();
      tipRef.current?.show({
        content,
        x: Math.max(
          0,
          Math.min(
            event.clientX - bounds.left + 14,
            bounds.width - TOOLTIP_WIDTH
          )
        ),
        y: event.clientY - bounds.top + 16,
      });
    } else {
      tipRef.current?.hide();
    }

    clearHighlight();
    if (level === 1 && key) highlight(key);
  };

  const onMouseLeave = () => {
    tipRef.current?.hide();
    clearHighlight();
  };

  const spotNode =
    nodeOf(system, keyOf(preview)) || nodeOf(system, keyOf(focus));
  const base = systemBox(system);
  const Tile = system.mode === 'cluster' ? ClusterTile : SystemTile;
  const canvasBasis = base.w * MIN_SCALE + 2 * SCROLLER_PADDING;

  return (
    <GlyphPrefixContext value={glyphPrefix}>
      <div
        ref={rootRef}
        role="group"
        aria-label={`${system.sid} topology`}
        tabIndex={-1}
        className="tn-topology flex flex-wrap bg-white rounded-lg outline-none [container-type:inline-size]"
        style={{ '--tn-canvas-basis': `${canvasBasis}px` }}
      >
        <div
          ref={canvasRef}
          className="tn-canvas relative grow-[999] min-w-0 rounded-tl-lg [border-top-right-radius:clamp(0px,(var(--tn-canvas-basis)_+_340px_-_100cqw)*999,0.5rem)] [border-bottom-left-radius:clamp(0px,(100cqw_-_var(--tn-canvas-basis)_-_340px)*999,0.5rem)]"
          style={{ flexBasis: canvasBasis }}
        >
          <Crumbs
            system={system}
            node={node}
            problem={problem}
            onUp={() => go(upFrom(focus))}
          />
          <div className="overflow-x-auto p-2">
            <svg
              ref={svgRef}
              className="block mx-auto"
              style={{
                width: '100%',
                minWidth: base.w * MIN_SCALE,
                maxWidth: base.w * MAX_SCALE,
                aspectRatio: `${base.w} / ${base.h}`,
              }}
              onClick={(event) => activate(event.target)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  activate(event.target);
                }
              }}
              onMouseMove={onMouseMove}
              onMouseLeave={onMouseLeave}
            >
              <GlyphDefs />
              <Tile
                system={system}
                issue={issueFor(system, topologies.problems)}
                focusNode={level === 2 ? node.key : null}
                spotlight={spotNode && new Set(spotlightOf(system, spotNode))}
              />
            </svg>
          </div>
          <Legend system={system} />
          <Tooltip ref={tipRef} />
        </div>
        <TopologyPanel
          topologies={topologies}
          system={system}
          focus={focus}
          onFocus={go}
          onPreview={setPreview}
        />
      </div>
    </GlyphPrefixContext>
  );
}

export default SystemTopologyView;
