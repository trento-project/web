// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { renderWithRouter } from '@lib/test-utils';

import {
  buildHostsFromAscsErsClusterDetails,
  buildSapSystemsFromAscsErsClusterDetails,
  ascsErsClusterDetailsFactory,
  clusterFactory,
} from '@lib/test-utils/factories';
import { DEFAULT_TIMEZONE } from '@lib/timezones';

import { providerData } from '@common/ProviderLabel/ProviderLabel';

import AscsErsClusterDetails from './AscsErsClusterDetails';

describe('ClusterDetails AscsErsClusterDetails component', () => {
  it('should show the main details of a ASCS/ERS cluster', () => {
    const {
      cib_last_written: cibLastWritten,
      provider,
      details,
    } = clusterFactory.build({
      type: 'ascs_ers',
      cib_last_written: '2025-04-09T02:32:05Z',
    });

    const {
      sid,
      distributed,
      filesystem_resource_based: filesystemResourceBased,
    } = details.sap_systems[0];

    const sapSystems = buildSapSystemsFromAscsErsClusterDetails(details);
    const { ensa_version: ensaVersion } = sapSystems[0];

    renderWithRouter(
      <AscsErsClusterDetails
        cibLastWritten={cibLastWritten}
        provider={provider}
        hosts={buildHostsFromAscsErsClusterDetails(details)}
        sapSystems={sapSystems}
        details={details}
        timezone={DEFAULT_TIMEZONE}
      />
    );

    expect(screen.getByText('Provider').nextSibling).toHaveTextContent(
      providerData[provider].label
    );
    expect(screen.getByText('Cluster type').nextSibling).toHaveTextContent(
      'ASCS/ERS'
    );
    expect(screen.getByText('CIB last written').nextSibling).toHaveTextContent(
      '09 Apr 2025, 02:32:05'
    );
    expect(
      screen.getByText('Cluster maintenance').nextSibling
    ).toHaveTextContent('False');

    const sidContainer = screen.getByText('SID').nextSibling;

    expect(sidContainer).toHaveTextContent(sid);
    expect(sidContainer.querySelector('a')).toHaveAttribute(
      'href',
      `/sap_systems/${sapSystems[0].id}`
    );
    expect(screen.getByText('ENSA version').nextSibling).toHaveTextContent(
      ensaVersion === 'no_ensa' ? '-' : ensaVersion.toUpperCase()
    );
    expect(
      screen.getByText('ASCS/ERS distributed').nextSibling
    ).toHaveTextContent(distributed ? 'Yes' : 'No');
    expect(
      screen.getByText('Filesystem resource based').nextSibling
    ).toHaveTextContent(filesystemResourceBased ? 'Yes' : 'No');
  });

  it('should show nodes information', async () => {
    const {
      cib_last_written: cibLastWritten,
      provider,
      details,
    } = clusterFactory.build({
      type: 'ascs_ers',
    });

    const { nodes } = details.sap_systems[0];

    renderWithRouter(
      <AscsErsClusterDetails
        cibLastWritten={cibLastWritten}
        provider={provider}
        hosts={buildHostsFromAscsErsClusterDetails(details)}
        sapSystems={buildSapSystemsFromAscsErsClusterDetails(details)}
        details={details}
      />
    );

    const table = screen.getByRole('table');

    nodes.forEach(
      (
        {
          id: hostId,
          name: nodeName,
          roles,
          virtual_ips: virtualIps,
          filesystems,
        },
        index
      ) => {
        const row = table.querySelector(`tbody > tr:nth-child(${index + 1})`);
        const hostnameCell = row.querySelector('td:nth-child(1)');
        expect(hostnameCell).toHaveTextContent(nodeName);
        expect(hostnameCell.querySelector('a')).toHaveAttribute('href', hostId);
        expect(row.querySelector('td:nth-child(2)')).toHaveTextContent(
          roles[0].toUpperCase()
        );
        expect(row.querySelector('td:nth-child(3)')).toHaveTextContent(
          virtualIps[0]
        );
        expect(row.querySelector('td:nth-child(4)')).toHaveTextContent(
          filesystems[0]
        );
      }
    );
  });

  it('should change selected SAP system details', async () => {
    const user = userEvent.setup();

    const {
      cib_last_written: cibLastWritten,
      provider,
      details,
    } = clusterFactory.build({
      type: 'ascs_ers',
      details: ascsErsClusterDetailsFactory.build({ sap_systems_count: 2 }),
    });

    const {
      sid: sid1,
      nodes: [{ name: nodeName1 }],
    } = details.sap_systems[0];
    const {
      sid: sid2,
      nodes: [{ name: nodeName2 }],
    } = details.sap_systems[1];

    renderWithRouter(
      <AscsErsClusterDetails
        cibLastWritten={cibLastWritten}
        provider={provider}
        hosts={buildHostsFromAscsErsClusterDetails(details)}
        sapSystems={buildSapSystemsFromAscsErsClusterDetails(details)}
        details={details}
      />
    );

    expect(screen.getByText(sid1)).toBeInTheDocument();
    expect(screen.getByText(nodeName1)).toBeInTheDocument();
    await user.click(screen.getByTestId('right-arrow'));
    expect(screen.getByText(sid2)).toBeInTheDocument();
    expect(screen.getByText(nodeName2)).toBeInTheDocument();
  });

  it('should show the SID even if the sap systems enriched data is not available', () => {
    const {
      cib_last_written: cibLastWritten,
      provider,
      details,
    } = clusterFactory.build({
      type: 'ascs_ers',
    });

    const { sid } = details.sap_systems[0];

    renderWithRouter(
      <AscsErsClusterDetails
        cibLastWritten={cibLastWritten}
        provider={provider}
        hosts={buildHostsFromAscsErsClusterDetails(details)}
        sapSystems={[]}
        details={details}
      />
    );

    const sidContainer = screen.getByText('SID').nextSibling;

    expect(sidContainer).toHaveTextContent(sid);
    expect(sidContainer.querySelector('a')).toBeNull();
  });

  it('should not display a host link for unregistered hosts', () => {
    const {
      cib_last_written: cibLastWritten,
      provider,
      details,
    } = clusterFactory.build({ type: 'ascs_ers' });

    const hosts = buildHostsFromAscsErsClusterDetails(details);
    const unregisteredHost = hosts.pop();

    renderWithRouter(
      <AscsErsClusterDetails
        hosts={hosts}
        cibLastWritten={cibLastWritten}
        provider={provider}
        sapSystems={[]}
        details={details}
      />
    );
    const unregisteredHostContainer = screen.getByText(
      unregisteredHost.hostname
    );

    expect(unregisteredHostContainer).not.toHaveAttribute('href');
  });

  it('should display infos about node details', async () => {
    const {
      cib_last_written: cibLastWritten,
      provider,
      details,
    } = clusterFactory.build({
      type: 'ascs_ers',
      details: ascsErsClusterDetailsFactory.build({ sap_systems_count: 2 }),
    });

    const sapSystems = buildSapSystemsFromAscsErsClusterDetails(details);

    const {
      nodes: [{ attributes }],
    } = details.sap_systems[0];

    renderWithRouter(
      <AscsErsClusterDetails
        cibLastWritten={cibLastWritten}
        provider={provider}
        hosts={buildHostsFromAscsErsClusterDetails(details)}
        sapSystems={sapSystems}
        details={details}
      />
    );

    await userEvent.click(screen.getAllByText('Details')[0]);

    expect(screen.getByText('Node Details')).toBeInTheDocument();
    expect(screen.getByText('Attributes')).toBeInTheDocument();

    Object.keys(attributes).forEach((key) => {
      screen.getAllByText(key).forEach((element) => {
        expect(element).toBeInTheDocument();
      });

      screen.getAllByText(attributes[key]).forEach((element) => {
        expect(element).toBeInTheDocument();
      });
    });
  });

  it('should format CIB last written using provided timezone', () => {
    const {
      cib_last_written: cibLastWritten,
      provider,
      details,
    } = clusterFactory.build({
      type: 'ascs_ers',
      cib_last_written: '2024-01-10T23:30:00Z',
    });

    renderWithRouter(
      <AscsErsClusterDetails
        cibLastWritten={cibLastWritten}
        provider={provider}
        hosts={buildHostsFromAscsErsClusterDetails(details)}
        sapSystems={buildSapSystemsFromAscsErsClusterDetails(details)}
        details={details}
        timezone="Pacific/Kiritimati"
      />
    );

    expect(screen.getByText('CIB last written').nextSibling).toHaveTextContent(
      '11 Jan 2024, 13:30:00'
    );
  });

  describe('topology', () => {
    const renderAscsErs = (props = {}) => {
      const {
        cib_last_written: cibLastWritten,
        provider,
        details,
      } = clusterFactory.build({ type: 'ascs_ers' });

      renderWithRouter(
        <AscsErsClusterDetails
          cibLastWritten={cibLastWritten}
          provider={provider}
          hosts={buildHostsFromAscsErsClusterDetails(details)}
          sapSystems={buildSapSystemsFromAscsErsClusterDetails(details)}
          details={details}
          {...props}
        />
      );
    };

    it('shows the topology section before the node table', () => {
      renderAscsErs({ topology: <div>topology content</div> });

      const topology = screen.getByRole('heading', { name: 'Topology' });

      expect(screen.getByText('topology content')).toBeInTheDocument();
      expect(
        topology.compareDocumentPosition(screen.getByRole('table')) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });

    it('keeps a space between the topology section and the node table', () => {
      renderAscsErs({ topology: <div>topology content</div> });

      expect(screen.getByText('topology content').parentElement).toHaveClass(
        'mb-8'
      );
    });

    it('clips the topology to the rounded corners of its card', () => {
      renderAscsErs({ topology: <div>topology content</div> });

      expect(screen.getByText('topology content').parentElement).toHaveClass(
        'rounded-lg',
        'overflow-hidden'
      );
    });

    it('draws the topology section as a card like the other sections', () => {
      renderAscsErs({ topology: <div>topology content</div> });

      expect(screen.getByText('topology content').parentElement).toHaveClass(
        'bg-white',
        'shadow',
        'rounded-lg'
      );
    });

    it('has no topology section without the prop', () => {
      renderAscsErs();

      expect(
        screen.queryByRole('heading', { name: 'Topology' })
      ).not.toBeInTheDocument();
    });
  });
});
