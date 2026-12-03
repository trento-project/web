// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { faker } from '@faker-js/faker';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { renderWithRouter } from '@lib/test-utils';
import { healthSummaryFactory } from '@lib/test-utils/factories';
import { readViewSetting, writeViewSetting } from '@lib/viewSettings';

import HomeHealthSummary from './HomeHealthSummary';

const homeHealthSummaryData = [
  healthSummaryFactory.build({
    application_cluster_health: 'passing',
    application_health: 'passing',
    database_cluster_health: 'passing',
    database_health: 'passing',
    hosts_health: 'critical',
    sapsystem_health: 'passing',
    sid: 'NWD',
    database_sid: 'HDD',
  }),
  healthSummaryFactory.build({
    application_cluster_health: 'critical',
    application_health: 'passing',
    database_health: 'passing',
    hosts_health: 'passing',
    sapsystem_health: 'passing',
  }),
  healthSummaryFactory.build({
    database_cluster_health: 'passing',
    database_health: 'critical',
    hosts_health: 'passing',
    sapsystem_health: 'passing',
  }),
  healthSummaryFactory.build({
    application_cluster_id: null,
    database_cluster_id: null,
    application_cluster_health: null,
    database_cluster_health: null,
    application_health: 'critical',
    database_health: 'passing',
    hosts_health: 'passing',
    sapsystem_health: 'passing',
  }),
  healthSummaryFactory.build({
    application_cluster_stale_at: faker.date.past(),
    application_stale_at: faker.date.past(),
    database_cluster_stale_at: faker.date.past(),
    database_stale_at: faker.date.past(),
    hosts_health: 'critical',
    hosts_stale_at: faker.date.past(),
  }),
];

describe('HomeHealthSummary component', () => {
  beforeEach(() => {
    // Restore filter settings
    window.sessionStorage.clear();
  });

  it('should have a clickable SAP INSTANCE icon with link to the belonging instance', () => {
    const { container } = renderWithRouter(
      <HomeHealthSummary
        sapSystemsHealth={homeHealthSummaryData}
        loading={false}
      />
    );
    const [{ id }] = homeHealthSummaryData;

    expect(
      container
        .querySelector(':nth-child(1) > :nth-child(1) > a')
        .getAttribute('href')
    ).toContain(`/sap_systems/${id}`);
  });

  it('should have clickable cluster icons with links to the correct cluster when available', () => {
    const { container } = renderWithRouter(
      <HomeHealthSummary
        sapSystemsHealth={homeHealthSummaryData}
        loading={false}
      />
    );
    const [
      {
        application_cluster_id: applicationClusterId,
        database_cluster_id: databaseClusterId,
      },
    ] = homeHealthSummaryData;

    expect(
      container
        .querySelector(':nth-child(1) > :nth-child(3) > a')
        .getAttribute('href')
    ).toContain(`/clusters/${applicationClusterId}`);

    expect(
      container
        .querySelector(':nth-child(1) > :nth-child(5) > a')
        .getAttribute('href')
    ).toContain(`/clusters/${databaseClusterId}`);

    expect(
      container.querySelector(':nth-child(4) > :nth-child(3) > a')
    ).toBeNull();

    expect(
      container.querySelector(':nth-child(4) > :nth-child(5) > a')
    ).toBeNull();

    expect(
      container
        .querySelector(':nth-child(4) > :nth-child(3) > svg')
        .classList.toString()
    ).toContain('hover:opacity-100');
  });

  it('should have a working link to the passing checks in the overview component', () => {
    const { container } = renderWithRouter(
      <HomeHealthSummary
        sapSystemsHealth={homeHealthSummaryData}
        loading={false}
      />
    );

    expect(
      container
        .querySelector(':nth-child(1) > :nth-child(6) > a')
        .getAttribute('href')
    ).toContain('/hosts?sid=NWD&sid=HDD');
  });

  it('should display stale SAP systems with gray background and stale icons', () => {
    renderWithRouter(
      <HomeHealthSummary
        sapSystemsHealth={homeHealthSummaryData}
        loading={false}
        userTimezone="Etc/UTC"
      />
    );

    const rows = screen.getByRole('table').querySelectorAll('tbody > tr');
    const inSyncRow = rows[0];
    const staleRow = rows[4];

    expect(inSyncRow).not.toHaveClass('bg-gray-100');
    within(inSyncRow)
      .getAllByRole('img', { name: /health/i })
      .forEach((icon) => {
        expect(icon).not.toHaveAttribute('data-stale');
      });

    expect(staleRow).toHaveClass('bg-gray-100');
    within(staleRow)
      .getAllByRole('img', { name: /health/i })
      .forEach((icon) => {
        expect(icon).toHaveAttribute('data-stale');
      });
  });

  describe('pagination', () => {
    it('pages the table', async () => {
      const user = userEvent.setup();
      const systems = Array.from({ length: 12 }, (_, i) =>
        healthSummaryFactory.build({ sid: `S${String(i).padStart(2, '0')}` })
      );

      renderWithRouter(
        <HomeHealthSummary sapSystemsHealth={systems} loading={false} />
      );

      expect(screen.getByText('S00')).toBeInTheDocument();
      expect(screen.queryByText('S11')).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'next-page' }));

      expect(screen.getByText('S11')).toBeInTheDocument();
      expect(screen.queryByText('S00')).not.toBeInTheDocument();
    });
  });

  describe('expandable rows', () => {
    const renderWithTopology = () => {
      const renderSystemTopology = jest.fn((id) => (
        <div data-testid={`topology-${id}`} />
      ));
      renderWithRouter(
        <HomeHealthSummary
          sapSystemsHealth={homeHealthSummaryData}
          loading={false}
          renderSystemTopology={renderSystemTopology}
        />
      );
      return renderSystemTopology;
    };

    it('expands a row into the topology of its SAP system', async () => {
      const user = userEvent.setup();
      renderWithTopology();
      const [{ id }] = homeHealthSummaryData;

      await user.click(screen.getAllByLabelText('collapsible-icon-cell')[0]);

      expect(screen.getByTestId(`topology-${id}`)).toBeInTheDocument();
    });

    it('keeps a wide topology from widening the table', async () => {
      const user = userEvent.setup();
      renderWithTopology();
      const [{ id }] = homeHealthSummaryData;

      await user.click(screen.getAllByLabelText('collapsible-icon-cell')[0]);

      expect(screen.getByTestId(`topology-${id}`).parentElement).toHaveClass(
        'w-0',
        'min-w-full'
      );
    });

    it('separates an expanded row from the next one', async () => {
      const user = userEvent.setup();
      renderWithTopology();
      const [{ id }] = homeHealthSummaryData;

      await user.click(screen.getAllByLabelText('collapsible-icon-cell')[0]);

      expect(screen.getByTestId(`topology-${id}`).parentElement).toHaveClass(
        'border-b',
        'border-gray-200'
      );
    });

    it('shows the expand arrow on collapsed rows', () => {
      renderWithTopology();

      screen
        .getAllByLabelText('collapsible-icon-cell')
        .forEach((cell) => expect(cell.querySelector('svg')).not.toBeNull());
    });

    it('renders no topology for collapsed rows', () => {
      const renderSystemTopology = renderWithTopology();

      expect(renderSystemTopology).not.toHaveBeenCalled();
    });

    it('keeps the rows plain without the prop', () => {
      renderWithRouter(
        <HomeHealthSummary
          sapSystemsHealth={homeHealthSummaryData}
          loading={false}
        />
      );

      expect(
        screen.queryByLabelText('collapsible-icon-cell')
      ).not.toBeInTheDocument();
    });
  });

  describe('health box filter behaviour', () => {
    it('should put the filters values in the query string when health filters are selected', async () => {
      const user = userEvent.setup();

      const { container } = renderWithRouter(
        <HomeHealthSummary
          sapSystemsHealth={homeHealthSummaryData}
          loading={false}
        />
      );

      expect(container.querySelector('tbody').childNodes.length).toEqual(5);

      const cases = [
        ['passing', 1],
        ['warning', 1],
        ['critical', 5],
      ];

      for (const [health, results] of cases) {
        await user.click(
          screen.getByTestId(`health-box-${health}-not-selected`)
        );

        expect(container.querySelector('tbody').childNodes.length).toEqual(
          results
        );

        expect(window.location.search).toEqual(`?health=${health}`);

        await user.click(screen.getByTestId(`health-box-${health}-selected`));
      }

      expect(window.location.search).toEqual('');

      for (const [health] of cases) {
        await user.click(
          screen.getByTestId(`health-box-${health}-not-selected`)
        );
      }

      expect(window.location.search).toEqual(
        '?health=passing&health=warning&health=critical'
      );
    });

    it('should restore the stored filters when landing on a bare url', async () => {
      writeViewSetting('dashboard', 'health=passing');

      const { container } = renderWithRouter(
        <HomeHealthSummary
          sapSystemsHealth={homeHealthSummaryData}
          loading={false}
        />
      );

      await waitFor(() =>
        expect(window.location.search).toEqual('?health=passing')
      );

      expect(container.querySelector('tbody').childNodes.length).toEqual(1);
      expect(
        screen.getByTestId('health-box-passing-selected')
      ).toBeInTheDocument();
    });

    it('should let the filters in the url win over the stored ones', async () => {
      writeViewSetting('dashboard', 'health=critical');

      const { container } = renderWithRouter(
        <HomeHealthSummary
          sapSystemsHealth={homeHealthSummaryData}
          loading={false}
        />,
        { route: '/?health=passing' }
      );

      expect(container.querySelector('tbody').childNodes.length).toEqual(1);

      await waitFor(() =>
        expect(readViewSetting('dashboard')).toEqual('health=passing')
      );
    });

    it('should store the selected filters', async () => {
      const user = userEvent.setup();

      renderWithRouter(
        <HomeHealthSummary
          sapSystemsHealth={homeHealthSummaryData}
          loading={false}
        />
      );

      await user.click(screen.getByTestId('health-box-passing-not-selected'));

      await waitFor(() =>
        expect(readViewSetting('dashboard')).toEqual('health=passing')
      );

      await user.click(screen.getByTestId('health-box-warning-not-selected'));

      await waitFor(() =>
        expect(readViewSetting('dashboard')).toEqual(
          'health=passing&health=warning'
        )
      );
    });
  });
});
