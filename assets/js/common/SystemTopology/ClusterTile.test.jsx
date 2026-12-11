// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import { buildTopologies } from './model';
import { buildClusterView } from './clusterView';
import { demoTopologyLists } from './demoTopology';
import { issueFor } from './labels';
import ClusterTile from './ClusterTile';

const viewOf = (id, change = (lists) => lists) => {
  const lists = change(demoTopologyLists());
  const topologies = buildTopologies(lists);
  const view = buildClusterView(
    lists.clusters.find((cluster) => cluster.id === id),
    topologies
  );
  return { view, issue: issueFor(view, topologies.problems) };
};

const renderTile = ({ view, issue }, props = {}) =>
  render(
    <svg>
      <ClusterTile system={view} issue={issue} {...props} />
    </svg>
  );

const nwp = viewOf('nwp_cluster-id');

describe('ClusterTile', () => {
  it('draws the cluster frame with its header', () => {
    const { container } = renderTile(nwp);
    const frame = container.querySelector('.tn-cframe');

    expect(frame).toHaveClass('tn-h-critical');
    expect(frame).toHaveTextContent('nwp_cluster');
    expect(frame).toHaveTextContent('ASCS/ERS');
    expect(frame).toHaveTextContent('Azure, 2 nodes, 9 resources');
    expect(frame.querySelector('use').getAttribute('href')).toMatch(
      /-critical$/
    );
  });

  it('fits the background to the drawing', () => {
    const { container } = renderTile(nwp);
    const background = container.querySelector('.tn-tile-bg');

    expect(Number(background.getAttribute('width'))).toBe(nwp.view.width);
    expect(Number(background.getAttribute('height'))).toBe(nwp.view.height);
  });

  it('marks the path from a failing piece to the SAP system', () => {
    const { container } = renderTile(nwp);

    expect(
      container.querySelector(
        '[data-edge="app:nwp-id:vmnwp02-id:10>host:vmnwp02-id"]'
      )
    ).toHaveClass('tn-cause', 'tn-c-critical');
    expect(
      container.querySelector(
        '[data-edge="app:nwp-id:vmnwp01-id:00>host:vmnwp01-id"]'
      )
    ).not.toHaveClass('tn-cause');
    expect(
      container.querySelectorAll('line.tn-nbr-wire.tn-cause.tn-c-critical')
    ).toHaveLength(2);
  });

  it('draws the system replication as an arrow coloured by its state', () => {
    const { container, unmount } = renderTile(viewOf('hana_cluster_hdp-id'));
    const replication = container.querySelector('.tn-sr');

    expect(replication).toHaveClass('tn-sr-passing');
    expect(replication.querySelector('polygon')).toBeInTheDocument();
    expect(replication).toHaveTextContent('sync, logreplay');

    unmount();
    const { container: failing } = renderTile(viewOf('hana_cluster_hdq-id'));

    expect(failing.querySelector('.tn-sr')).toHaveClass('tn-sr-critical');
    expect(failing.querySelector('.tn-sr')).toHaveTextContent('SFAIL');
  });

  it('spotlights the given keys, with the name of a host', () => {
    const { container } = renderTile(nwp, {
      spotlight: new Set(['host:vmnwp01-id']),
    });

    expect(container.querySelector('.tn-body')).toHaveClass('tn-spotlit');
    expect(screen.getByRole('button', { name: 'Host vmnwp01' })).toHaveClass(
      'tn-lit'
    );
    expect(screen.getByRole('link', { name: 'Go to vmnwp01' })).toHaveClass(
      'tn-lit'
    );
    expect(
      screen.getByRole('button', { name: 'Host vmnwp02' })
    ).not.toHaveClass('tn-lit');
  });

  it('draws a node that matches no host as a card that opens nothing', () => {
    renderTile(
      viewOf('nwp_cluster-id', (lists) => ({
        ...lists,
        hosts: lists.hosts.filter(({ id }) => id !== 'vmnwp02-id'),
      }))
    );

    expect(screen.getByText('vmnwp02')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Go to vmnwp02' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /vmnwp02/ })
    ).not.toBeInTheDocument();
    expect(screen.getByText('ERS')).toBeInTheDocument();
  });

  it('draws the SAP system it does not know as a box without a link', () => {
    renderTile(
      viewOf('nwp_cluster-id', (lists) => ({
        ...lists,
        sapSystems: lists.sapSystems.filter(({ sid }) => sid !== 'NWP'),
      }))
    );

    expect(screen.getByText('Not registered')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Go to NWP' })
    ).not.toBeInTheDocument();
  });

  it('lists the stopped resources', () => {
    renderTile(
      viewOf('hana_cluster_hdp-id', (lists) => ({
        ...lists,
        clusters: lists.clusters.map((cluster) =>
          cluster.id === 'hana_cluster_hdp-id'
            ? {
                ...cluster,
                details: {
                  ...cluster.details,
                  resources: [
                    ...cluster.details.resources,
                    {
                      ...cluster.details.resources[3],
                      node: null,
                      role: 'Stopped',
                      status: null,
                    },
                  ],
                },
              }
            : cluster
        ),
      }))
    );

    expect(
      screen.getByText('Stopped resources: SAPHanaTopology')
    ).toBeInTheDocument();
  });

  it('lists the resources of a host card with their state', () => {
    renderTile(nwp);
    const card = screen.getByRole('button', { name: 'Host vmnwp01' });
    const texts = (selector) =>
      [...card.querySelectorAll(selector)].map(
        ({ textContent }) => textContent
      );

    expect(texts('.tn-cres')).toEqual([
      'stonith:external/sbd',
      'IPaddr2',
      'Filesystem',
      'SAPInstance',
      'azure-lb',
    ]);
    expect(texts('.tn-cres-s')).toEqual(Array(5).fill('Started'));
  });
});
