// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React, { useMemo } from 'react';
import { Link } from 'react-router';
import classNames from 'classnames';

import { STALE_ROW } from '@lib/tables';

import Table from '@common/Table';
import HealthIcon from '@common/HealthIcon';
import PageHeader from '@common/PageHeader';

import { changeSearchParams } from '@lib/searchParams';
import usePersistentSearchParams from '@hooks/usePersistentSearchParams';
import HealthSummary from '@pages/HealthSummary';

import { getCounters, isMostRelevantPrio } from './summarySelection';

const HEALTH_PARAM = 'health';

const buildHealthSummaryTableConfig = (renderSystemTopology) => ({
  collapsibleDetailRenderer: renderSystemTopology
    ? (row, { rowExpanded }) => (
        <div
          className={classNames('w-0 min-w-full', {
            'border-b border-gray-200': rowExpanded,
          })}
        >
          {rowExpanded && renderSystemTopology(row.id)}
        </div>
      )
    : undefined,
  pagination: true,
  usePadding: false,
  rowClassName: ({
    applicationStaleAt,
    applicationClusterStaleAt,
    databaseStaleAt,
    databaseClusterStaleAt,
    hostsStaleAt,
  }) =>
    classNames({
      [STALE_ROW]: [
        applicationStaleAt,
        applicationClusterStaleAt,
        databaseStaleAt,
        databaseClusterStaleAt,
        hostsStaleAt,
      ].some(Boolean),
    }),
  columns: [
    {
      title: 'SID',
      key: 'sid',
      className: 'w-1/6',
      render: (content, item) => (
        <Link
          className="text-jungle-green-500 hover:opacity-75"
          to={`/sap_systems/${item.id}`}
        >
          {content}
        </Link>
      ),
    },
    {
      title: 'Application instances',
      key: 'applicationHealth',
      className: 'text-center w-1/6',
      render: (content, item) => (
        <Link to={`/sap_systems/${item.id}`}>
          <HealthIcon
            health={content}
            staleAt={item.applicationStaleAt}
            timezone={item.userTimezone}
            ariaLabelPrefix={'Application'}
            centered
            isLink
          />
        </Link>
      ),
    },
    {
      title: 'Application cluster',
      key: 'applicationClusterHealth',
      className: 'text-center w-1/6',
      render: (content, item) => {
        const linkToCluster = `/clusters/${item.applicationClusterId}`;

        return item?.applicationClusterId ? (
          <Link to={linkToCluster}>
            <HealthIcon
              health={content}
              staleAt={item.applicationClusterStaleAt}
              timezone={item.userTimezone}
              ariaLabelPrefix={'Application Cluster'}
              centered
              isLink
            />
          </Link>
        ) : (
          <HealthIcon health={'not_available'} centered hoverOpacity={false} />
        );
      },
    },
    {
      title: 'Database',
      key: 'databaseHealth',
      className: 'text-center w-1/6',
      render: (content, item) => {
        const linkToDatabase = `/databases/${item.databaseId}`;
        return (
          <Link to={linkToDatabase}>
            <HealthIcon
              health={content}
              staleAt={item.databaseStaleAt}
              timezone={item.userTimezone}
              ariaLabelPrefix={'Database'}
              centered
              isLink
            />
          </Link>
        );
      },
    },
    {
      title: 'Database cluster',
      key: 'databaseClusterHealth',
      className: 'text-center w-1/6',
      render: (content, item) => {
        const linkToCluster = `/clusters/${item.databaseClusterId}`;

        return item?.databaseClusterId ? (
          <Link to={linkToCluster}>
            <HealthIcon
              health={content}
              staleAt={item.databaseClusterStaleAt}
              timezone={item.userTimezone}
              ariaLabelPrefix={'Database Cluster'}
              centered
              isLink
            />
          </Link>
        ) : (
          <HealthIcon health={'not_available'} centered hoverOpacity={false} />
        );
      },
    },
    {
      title: 'Hosts',
      key: 'hostsHealth',
      className: 'text-center w-1/6',
      render: (content, item) => {
        const linkToHosts = `/hosts?sid=${item.sid}&sid=${item.databaseSid}`;
        return (
          <Link to={linkToHosts}>
            <HealthIcon
              health={content}
              staleAt={item.hostsStaleAt}
              timezone={item.userTimezone}
              ariaLabelPrefix={'Hosts'}
              centered
              isLink
            />
          </Link>
        );
      },
    },
  ],
});

function HomeHealthSummary({
  sapSystemsHealth,
  loading,
  userTimezone,
  renderSystemTopology,
}) {
  const tableConfig = useMemo(
    () => buildHealthSummaryTableConfig(renderSystemTopology),
    [renderSystemTopology]
  );

  const [searchParams, setSearchParams] =
    usePersistentSearchParams('dashboard');

  const healthFilters = searchParams.getAll(HEALTH_PARAM);

  const counters = getCounters(sapSystemsHealth);

  const activeFilters = healthFilters.reduce(
    (acc, curr) => ({ ...acc, [curr]: true }),
    {}
  );

  const summaryData =
    healthFilters.length === 0
      ? sapSystemsHealth
      : sapSystemsHealth.filter((entry) =>
          healthFilters.some((filter) => isMostRelevantPrio(entry, filter))
        );

  const onFiltersChange = (filterValue) => {
    const newFilters = healthFilters.includes(filterValue)
      ? healthFilters.filter((f) => f !== filterValue)
      : [...healthFilters, filterValue];
    setSearchParams(changeSearchParams({ [HEALTH_PARAM]: newFilters }));
  };

  const normalizedSummaryData = summaryData.map((summaryDataEntry) => ({
    applicationClusterHealth: summaryDataEntry.application_cluster_health,
    applicationClusterId: summaryDataEntry.application_cluster_id,
    applicationClusterStaleAt: summaryDataEntry.application_cluster_stale_at,
    databaseClusterHealth: summaryDataEntry.database_cluster_health,
    databaseClusterId: summaryDataEntry.database_cluster_id,
    databaseClusterStaleAt: summaryDataEntry.database_cluster_stale_at,
    databaseHealth: summaryDataEntry.database_health,
    databaseId: summaryDataEntry.database_id,
    databaseSid: summaryDataEntry.database_sid,
    databaseStaleAt: summaryDataEntry.database_stale_at,
    hostsHealth: summaryDataEntry.hosts_health,
    hostsStaleAt: summaryDataEntry.hosts_stale_at,
    id: summaryDataEntry.id,
    sid: summaryDataEntry.sid,
    applicationHealth: summaryDataEntry.application_health,
    applicationStaleAt: summaryDataEntry.application_stale_at,
    userTimezone,
  }));

  return loading ? (
    <div>Loading...</div>
  ) : (
    <div data-testid="home-health-summary">
      <PageHeader className="font-bold">At a glance</PageHeader>
      <div className="bg-white rounded-lg shadow">
        <div className="px-4 py-2">
          <h5 className="text-xl">Global Health</h5>

          <HealthSummary
            {...counters}
            onFilterChange={onFiltersChange}
            activeFilters={activeFilters}
          />
        </div>

        <Table
          config={tableConfig}
          data={normalizedSummaryData}
          roundedTop={false}
          searchParams={searchParams}
          setSearchParams={setSearchParams}
        />
      </div>
    </div>
  );
}

export default HomeHealthSummary;
