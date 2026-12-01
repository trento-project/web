// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { render, screen } from '@testing-library/react';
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

  it('draws no host or cluster card over the drawing', () => {
    const { container } = renderTile();

    expect(container.querySelector('.tn-l2')).not.toBeInTheDocument();
    expect(container.querySelector('.tn-card')).not.toBeInTheDocument();
  });

  it('draws each host as a box with its name, provider and address, and its health reason', () => {
    const { container } = renderTile();
    const host = system.nodes['host:vmnwp01-id'].host;
    const box = byKey(container, 'host:vmnwp01-id');

    expect(box).toHaveTextContent('vmnwp01');
    expect(box).toHaveTextContent(`${host.provider}, ${host.ip_addresses[0]}`);
    expect(box).toHaveTextContent('All facets passing');
  });

  describe('a database shared with other SAP systems', () => {
    const nwq = topologies.byID['nwq-id'];
    const renderShared = (props = {}) =>
      render(
        <svg>
          <SystemTile
            system={nwq}
            issue={issuesOf(topologies).get(nwq.id)}
            {...props}
          />
        </svg>
      );

    it('draws a box that opens each other SAP system', () => {
      renderShared();

      const box = screen.getByRole('link', { name: 'Go to S4Q' });

      expect(box).toHaveAttribute('data-goto', '/sap_systems/s4q-id');
      expect(box).toHaveAttribute('tabindex', '0');
      expect(box).toHaveTextContent('S4Q');
      expect(box).toHaveTextContent('2 instances, tenant HDQ');
      expect(
        screen.getByText('Other SAP systems using HDQ')
      ).toBeInTheDocument();
    });

    it('no longer draws the shared with chips', () => {
      renderShared();

      expect(screen.queryByText('Shared with')).not.toBeInTheDocument();
      expect(screen.getAllByRole('link')).toHaveLength(1);
    });

    it('joins the boxes to the top of the database tier', () => {
      const { container } = renderShared();
      const tierTop = String(nwq.nodes['tier:db'].y);
      const wires = [...container.querySelectorAll('line.tn-nbr-wire')];

      expect(wires).toHaveLength(nwq.band.wires.length);
      expect(
        wires.filter((wire) => wire.getAttribute('y2') === tierTop)
      ).toHaveLength(1);
    });

    it('lights the boxes with the database tier', () => {
      renderShared({ spotlight: new Set(['tier:db']) });

      expect(screen.getByRole('link', { name: 'Go to S4Q' })).toHaveClass(
        'tn-lit'
      );
    });

    it('lights the band label with the boxes, and dims it with them', () => {
      const { container, rerender } = renderShared({
        spotlight: new Set(['tier:db']),
      });

      expect(screen.getByText('Other SAP systems using HDQ')).toHaveClass(
        'tn-band-label',
        'tn-lit'
      );

      rerender(
        <svg>
          <SystemTile
            system={nwq}
            issue={issuesOf(topologies).get(nwq.id)}
            spotlight={new Set(['host:vmnwqapp01-id'])}
          />
        </svg>
      );

      expect(container.querySelector('.tn-body')).toHaveClass('tn-spotlit');
      expect(screen.getByText('Other SAP systems using HDQ')).not.toHaveClass(
        'tn-lit'
      );
    });

    it('fits the background to the drawing below the band', () => {
      const { container } = renderShared();
      const bottom = Math.max(
        ...Object.values(nwq.nodes).map(({ y, h }) => y + h)
      );
      const height = Number(
        container.querySelector('.tn-tile-bg').getAttribute('height')
      );

      expect(height - bottom).toBeGreaterThanOrEqual(8);
      expect(height - bottom).toBeLessThanOrEqual(16);
    });
  });

  it('draws no band without other SAP systems on the database', () => {
    renderTile();

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText(/SAP systems using/)).not.toBeInTheDocument();
  });
});
