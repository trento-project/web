// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { isInaccessible, render } from '@testing-library/react';
import '@testing-library/jest-dom';

import { buildTopologies } from './model';
import { demoTopologyLists } from './demoTopology';
import { issuesOf } from './labels';
import SystemTile from './SystemTile';

const topologies = buildTopologies(demoTopologyLists());
const system = topologies.byID['nwp-id'];
const issue = issuesOf(topologies).get(system.id);
const hostKeys = Object.values(system.nodes)
  .filter(({ kind }) => kind === 'host')
  .map(({ key }) => key);

const renderTile = (props = {}) =>
  render(
    <svg>
      <SystemTile system={system} issue={issue} {...props} />
    </svg>
  );

const byKey = (container, key) =>
  container.querySelector(`[data-key="${key}"]`);

describe('SystemTile', () => {
  it('draws the tiers, instances, hosts and cluster frames', () => {
    const { container } = renderTile();

    ['tier:app', 'tier:db', 'cluster:nwp_cluster-id', ...hostKeys].forEach(
      (key) => expect(byKey(container, key)).toBeInTheDocument()
    );
    expect(hostKeys.length).toBeGreaterThan(0);
  });

  it('marks the cause path of a failing piece', () => {
    const { container } = renderTile();

    expect(container.querySelectorAll('.tn-cause').length).toBeGreaterThan(0);
  });

  it('spotlights the given keys', () => {
    const { container } = renderTile({ spotlight: new Set(['tier:db']) });

    expect(byKey(container, 'tier:db')).toHaveClass('tn-lit');
    expect(container.querySelector('.tn-body')).toHaveClass('tn-spotlit');
  });

  it('shows the card of the focused host', () => {
    const { container } = renderTile({ focusNode: hostKeys[0] });

    expect(container.querySelectorAll('.tn-l2.tn-on')).toHaveLength(1);
  });

  it('shows no card without a focused node', () => {
    const { container } = renderTile();

    expect(container.querySelector('.tn-l2.tn-on')).not.toBeInTheDocument();
  });

  it('keeps the hidden cards out of the accessibility tree', () => {
    const { container } = renderTile({ focusNode: hostKeys[0] });
    const shown = container.querySelector('.tn-l2.tn-on');
    const hidden = [...container.querySelectorAll('.tn-l2:not(.tn-on)')];

    expect(hidden.length).toBeGreaterThan(0);
    hidden.forEach((card) => expect(isInaccessible(card)).toBe(true));
    expect(isInaccessible(shown)).toBe(false);
  });

  it('draws the shared database chips', () => {
    const shared = Object.values(topologies.byID).find(
      ({ sharedWith }) => sharedWith.length > 0
    );
    const { container } = render(
      <svg>
        <SystemTile
          system={shared}
          issue={issuesOf(topologies).get(shared.id)}
        />
      </svg>
    );

    expect(
      container.querySelector(`[data-goto="${[...shared.sharedWith][0].id}"]`)
    ).toBeInTheDocument();
  });
});
