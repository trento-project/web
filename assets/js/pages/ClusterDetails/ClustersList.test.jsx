// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import {
  clusterFactory,
  clusteredSapInstanceFactory,
  hostFactory,
  sapSystemApplicationInstanceFactory,
} from '@lib/test-utils/factories';
import { filterTable, clearFilter } from '@lib/test-utils/table';
import { renderWithRouter, withState } from '@lib/test-utils';
import { readViewSetting, writeViewSetting } from '@lib/viewSettings';
import {
  waiveOperationDisclaimer,
  CLUSTER_MAINTENANCE_CHANGE,
  CLUSTER_RESOURCE_REFRESH,
} from '@lib/operations';
import {
  CLUSTER_BULK_OPERATION_ID,
  bulkOperationRequested,
} from '@state/runningOperations';

import {
  ASCS_ERS,
  HANA_ASCS_ERS,
  HANA_SCALE_UP,
  HANA_SCALE_OUT,
} from '@lib/model/clusters';

import ClustersList from './ClustersList';

const cleanInitialState = {
  hostsList: {
    hosts: [],
  },
  clustersList: {
    clusters: [],
  },
  sapSystemsList: {
    sapSystems: [],
    applicationInstances: [],
    databaseInstances: [],
  },
  databasesList: {
    databaseInstances: [],
  },
  user: {
    abilities: [{ name: 'all', resource: 'all' }],
  },
  runningOperations: {},
};

describe('ClustersList component', () => {
  beforeEach(() => {
    // Restore filter settings
    window.sessionStorage.clear();
  });

  describe('tags operations', () => {
    it('should disable tag creation and deletion if the user abilities are not compatible', async () => {
      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters: clusterFactory.buildList(1, {
            tags: [{ value: 'Tag2' }, { value: 'Tag1' }],
          }),
        },
        user: {
          abilities: [{ name: 'all', resource: 'a_resource' }],
        },
      };

      const [StatefulClustersList] = withState(<ClustersList />, state);

      renderWithRouter(StatefulClustersList);
      expect(screen.queryByText('Add Tag')).toHaveClass('opacity-50');
      // grab the X
      expect(
        screen.queryByText('Tag1').children.item(0).children.item(0)
      ).toHaveClass('opacity-50');
      expect(
        screen.queryByText('Tag2').children.item(0).children.item(0)
      ).toHaveClass('opacity-50');
    });
  });

  describe('filtering', () => {
    const scenarios = [
      {
        filter: 'Health',
        options: ['unknown', 'passing', 'warning', 'critical'],
        state: {
          ...cleanInitialState,
          clustersList: {
            clusters: [].concat(
              clusterFactory.buildList(2, { health: 'unknown' }),
              clusterFactory.buildList(2, { health: 'passing' }),
              clusterFactory.buildList(2, { health: 'warning' }),
              clusterFactory.buildList(2, { health: 'critical' })
            ),
          },
        },
        expectedRows: 2,
      },
      {
        filter: 'Name',
        options: ['cluster1', 'cluster2'],
        state: {
          ...cleanInitialState,
          clustersList: {
            clusters: [].concat(
              clusterFactory.buildList(4),
              clusterFactory.buildList(1, { name: 'cluster1' }),
              clusterFactory.buildList(1, { name: 'cluster2' })
            ),
          },
        },
        expectedRows: 1,
      },
      {
        filter: 'SID',
        options: ['PRD', 'QAS', 'HA1'],
        state: {
          ...cleanInitialState,
          clustersList: {
            clusters: [].concat(
              clusterFactory.buildList(4),
              clusterFactory.buildList(2, {
                sap_instances: clusteredSapInstanceFactory.buildList(2, {
                  sid: 'PRD',
                }),
              }),
              clusterFactory.buildList(2, {
                sap_instances: clusteredSapInstanceFactory.buildList(2, {
                  sid: 'QAS',
                }),
              }),
              clusterFactory.buildList(2, {
                sap_instances: clusteredSapInstanceFactory.buildList(2, {
                  sid: 'HA1',
                }),
              })
            ),
          },
        },
        expectedRows: 2,
      },
      {
        filter: 'Type',
        options: ['hana_scale_up', 'ascs_ers'],
        state: {
          ...cleanInitialState,
          clustersList: {
            clusters: [].concat(
              clusterFactory.buildList(2, { type: 'unknown' }),
              clusterFactory.buildList(2, { type: 'hana_scale_up' }),
              clusterFactory.buildList(2, { type: 'ascs_ers' })
            ),
          },
        },
        expectedRows: 2,
      },
      {
        filter: 'Tags',
        options: ['Tag1', 'Tag2'],
        state: {
          ...cleanInitialState,
          clustersList: {
            clusters: [].concat(
              clusterFactory.buildList(2),
              clusterFactory.buildList(2, { tags: [{ value: 'Tag1' }] }),
              clusterFactory.buildList(2, { tags: [{ value: 'Tag2' }] })
            ),
          },
        },
        expectedRows: 2,
      },
    ];

    it.each(scenarios)(
      'should filter the table content by $filter filter',
      async ({ filter, options, state, expectedRows }) => {
        const user = userEvent.setup();

        const [StatefulClustersList] = withState(<ClustersList />, state);

        renderWithRouter(StatefulClustersList);

        for (const option of options) {
          await filterTable(user, filter, option);

          const table = screen.getByRole('table');
          await waitFor(() =>
            expect(table.querySelectorAll('tbody > tr')).toHaveLength(
              expectedRows
            )
          );

          await clearFilter(user, filter);
        }
      }
    );

    it('should show SIDs delimited by comma in multi-sid clusters', () => {
      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters: clusterFactory.buildList(1, {
            sap_instances: [
              clusteredSapInstanceFactory.build({ sid: 'HA1' }),
              clusteredSapInstanceFactory.build({ sid: 'HA2' }),
            ],
          }),
        },
      };

      const [StatefulClustersList] = withState(<ClustersList />, state);

      renderWithRouter(StatefulClustersList);

      expect(screen.getByText('HA1')).toBeVisible();
      expect(screen.getByText('HA2')).toBeVisible();
    });

    it('should put the filters values in the query string when filters are selected', async () => {
      const user = userEvent.setup();

      const tag = 'Tag1';
      const sap_instance = clusteredSapInstanceFactory.build();
      const clusters = clusterFactory.buildList(1, {
        sap_instances: [sap_instance],
        tags: [{ value: tag }],
      });
      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters,
        },
      };

      const {
        health,
        name,
        sap_instances: [{ sid }],
        type,
      } = clusters[0];

      const [StatefulClustersList] = withState(<ClustersList />, state);
      renderWithRouter(StatefulClustersList);

      const filters = [
        ['Health', health],
        ['Name', name],
        ['SID', sid],
        ['Type', type],
        ['Tags', tag],
      ];

      for (const [filter, option] of filters) {
        await filterTable(user, filter, option);
      }

      await waitFor(() =>
        expect(window.location.search).toEqual(
          `?health=${health}&name=${name}&sid=${sid}&type=${type}&tags=${tag}`
        )
      );
    });

    it('should restore the stored filters when landing on a bare url', async () => {
      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters: [].concat(
            clusterFactory.buildList(3, { health: 'critical' }),
            clusterFactory.buildList(2, { health: 'passing' })
          ),
        },
      };

      writeViewSetting('clusters', 'health=critical&itemsPerPage=20');

      const [StatefulClustersList] = withState(<ClustersList />, state);
      renderWithRouter(StatefulClustersList, { route: '/clusters' });

      await waitFor(() => {
        const params = new URLSearchParams(window.location.search);

        expect(params.get('health')).toEqual('critical');
        expect(params.get('itemsPerPage')).toEqual('20');
      });

      expect(
        screen.getByRole('table').querySelectorAll('tbody > tr')
      ).toHaveLength(3);
    });

    it('should let the filters in the url win over the stored ones', async () => {
      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters: [].concat(
            clusterFactory.buildList(3, { health: 'critical' }),
            clusterFactory.buildList(2, { health: 'passing' })
          ),
        },
      };

      writeViewSetting('clusters', 'health=critical');

      const [StatefulClustersList] = withState(<ClustersList />, state);
      renderWithRouter(StatefulClustersList, {
        route: '/clusters?health=passing',
      });

      await waitFor(() =>
        expect(
          screen.getByRole('table').querySelectorAll('tbody > tr')
        ).toHaveLength(2)
      );

      await waitFor(() =>
        expect(readViewSetting('clusters')).toEqual('health=passing')
      );
    });

    it('should store the selected filters', async () => {
      const user = userEvent.setup();

      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters: [].concat(
            clusterFactory.buildList(3, { health: 'critical' }),
            clusterFactory.buildList(2, { health: 'passing' })
          ),
        },
      };

      const [StatefulClustersList] = withState(<ClustersList />, state);
      renderWithRouter(StatefulClustersList, { route: '/clusters' });

      await filterTable(user, 'Health', 'critical');

      await waitFor(() =>
        expect(readViewSetting('clusters')).toEqual('health=critical')
      );
    });

    it('should store the selected items per page', async () => {
      const user = userEvent.setup();

      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters: clusterFactory.buildList(3),
        },
      };

      const [StatefulClustersList] = withState(<ClustersList />, state);
      renderWithRouter(StatefulClustersList, { route: '/clusters' });

      await user.click(screen.getByRole('combobox', { name: 'per-page' }));
      await user.click(screen.getByRole('option', { name: '50' }));

      await waitFor(() =>
        expect(readViewSetting('clusters')).toEqual('itemsPerPage=50')
      );
    });
  });

  describe('cluster type', () => {
    it('should add not supported tooltip to HANA+ASCS/ERS cluster types', async () => {
      const user = userEvent.setup();

      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters: clusterFactory.buildList(1, {
            type: 'hana_ascs_ers',
          }),
        },
      };

      const [StatefulClustersList] = withState(<ClustersList />, state);

      renderWithRouter(StatefulClustersList);

      const typeLabel = screen.getByText('HANA+ASCS/ERS');
      expect(typeLabel).toBeInTheDocument();

      await user.hover(typeLabel);
      expect(
        screen.getByText(
          'Cluster managing HANA and ASCS/ERS together is not supported by Trento'
        )
      ).toBeInTheDocument();
    });
  });

  describe('clustered SAP systems', () => {
    it('should identify SAP instance type correctly when SAP instance available', async () => {
      const sid = 'PRD';
      const instanceNumber = '00';
      const clusters = clusterFactory.buildList(1, {
        sap_instances: [{ sid, instance_number: instanceNumber }],
      });
      const hosts = hostFactory.buildList(1, { cluster_id: clusters[0].id });

      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters,
        },
        hostsList: {
          hosts,
        },
        sapSystemsList: {
          applicationInstances: sapSystemApplicationInstanceFactory.buildList(
            1,
            { sid, instance_number: instanceNumber, host_id: hosts[0].id }
          ),
        },
        databasesList: {
          databaseInstances: [],
        },
      };

      const [StatefulClustersList] = withState(<ClustersList />, state);

      renderWithRouter(StatefulClustersList);

      expect(screen.getByRole('link', { name: sid })).toBeInTheDocument();
    });

    it.each([
      { type: ASCS_ERS, tooltip: 'SAP system currently not registered' },
      { type: HANA_ASCS_ERS, tooltip: 'System currently not registered' },
      {
        type: HANA_SCALE_UP,
        tooltip: 'HANA database currently not registered',
      },
      {
        type: HANA_SCALE_OUT,
        tooltip: 'HANA database currently not registered',
      },
    ])(
      'should identify $type instance type correctly when SAP instance is not available',
      async ({ type, tooltip }) => {
        const user = userEvent.setup();
        const sid = 'PRD';

        const state = {
          ...cleanInitialState,
          clustersList: {
            clusters: clusterFactory.buildList(1, {
              type,
              sap_instances: [{ sid }],
            }),
          },
        };

        const [StatefulClustersList] = withState(<ClustersList />, state);

        renderWithRouter(StatefulClustersList);

        const sidLabel = screen.getByText(sid);
        expect(sidLabel).toBeInTheDocument();

        await user.hover(sidLabel);
        await expect(screen.getByText(tooltip)).toBeInTheDocument();
      }
    );
  });

  describe('stale clusters', () => {
    it('should display stale clusters with gray background and stale icon', () => {
      const staleDate = '2024-01-01T00:00:00.000Z';
      const state = {
        ...cleanInitialState,
        clustersList: {
          clusters: [
            clusterFactory.build({ health: 'passing', stale_at: staleDate }),
            clusterFactory.build({ health: 'passing', stale_at: null }),
          ],
        },
      };

      const [StatefulClustersList] = withState(<ClustersList />, state);

      renderWithRouter(StatefulClustersList);

      const rows = screen.getByRole('table').querySelectorAll('tbody > tr');
      expect(rows[0]).toHaveClass('bg-gray-100');
      expect(rows[1]).not.toHaveClass('bg-gray-100');

      const staleHealthCell = rows[0].querySelector('td:nth-child(1)');
      expect(
        staleHealthCell.querySelectorAll('[data-testid="eos-svg-component"]')
      ).toHaveLength(2);

      const inSyncHealthCell = rows[1].querySelector('td:nth-child(1)');
      expect(
        inSyncHealthCell.querySelectorAll('[data-testid="eos-svg-component"]')
      ).toHaveLength(1);
    });
  });

  describe('bulk operations', () => {
    beforeAll(() => waiveOperationDisclaimer());

    it.each([
      {
        operation: 'Cluster maintenance on',
        title: 'Maintenance change',
        expectedOperation: CLUSTER_MAINTENANCE_CHANGE,
        expectedParams: { maintenance: true },
      },
      {
        operation: 'Cluster maintenance off',
        title: 'Maintenance change',
        expectedOperation: CLUSTER_MAINTENANCE_CHANGE,
        expectedParams: { maintenance: false },
      },
      {
        operation: 'Refresh resources',
        title: 'Refresh resources',
        expectedOperation: CLUSTER_RESOURCE_REFRESH,
        expectedParams: {},
      },
    ])(
      'should list the selected clusters and request the $operation bulk operation',
      async ({ operation, title, expectedOperation, expectedParams }) => {
        const user = userEvent.setup();
        const clusters = [
          clusterFactory.build(),
          clusterFactory.build(),
          clusterFactory.build({ name: null }),
        ];
        const state = {
          ...cleanInitialState,
          clustersList: { clusters },
        };

        const [StatefulClustersList, store] = withState(
          <ClustersList operationsEnabled />,
          state
        );

        renderWithRouter(StatefulClustersList);

        const firstRow = screen.getByText(clusters[0].name).closest('tr');
        await user.click(
          within(firstRow).getByRole('checkbox', { name: 'Select row' })
        );

        const thirdRow = screen.getByText(clusters[2].id).closest('tr');
        await user.click(
          within(thirdRow).getByRole('checkbox', { name: 'Select row' })
        );

        await user.click(screen.getByRole('button', { name: 'Operations' }));
        await user.click(screen.getByRole('menuitem', { name: operation }));

        const modal = screen.getByRole('dialog');
        expect(within(modal).getByText(title)).toBeInTheDocument();
        const resourceList = within(modal)
          .getAllByRole('listitem')
          .map(({ textContent }) => textContent);
        expect(resourceList).toEqual([clusters[0].name, clusters[2].id]);

        await user.click(
          within(modal).getByRole('button', { name: 'Request' })
        );

        expect(store.getActions()).toEqual([
          bulkOperationRequested({
            bulkOperationID: CLUSTER_BULK_OPERATION_ID,
            targetGroupIDs: [clusters[0].id, clusters[2].id],
            operation: expectedOperation,
            params: expectedParams,
          }),
        ]);
        await waitFor(() =>
          expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        );
      }
    );

    it.each([
      {
        scenario: 'has no matching abilities',
        abilities: [],
        enabled: [],
      },
      {
        scenario: 'only has the maintenance change ability',
        abilities: [{ name: 'maintenance_change', resource: 'cluster' }],
        enabled: ['Cluster maintenance on', 'Cluster maintenance off'],
      },
      {
        scenario: 'only has the resource refresh ability',
        abilities: [{ name: 'resource_refresh', resource: 'cluster' }],
        enabled: ['Refresh resources'],
      },
    ])(
      'should disable the operations the user is not authorized for when the user $scenario',
      async ({ abilities, enabled }) => {
        const user = userEvent.setup();
        const clusters = clusterFactory.buildList(1);
        const state = {
          ...cleanInitialState,
          clustersList: { clusters },
          user: { abilities },
        };

        const [StatefulClustersList] = withState(
          <ClustersList operationsEnabled />,
          state
        );

        renderWithRouter(StatefulClustersList);

        const row = screen.getByText(clusters[0].name).closest('tr');
        await user.click(
          within(row).getByRole('checkbox', { name: 'Select row' })
        );

        await user.click(screen.getByRole('button', { name: 'Operations' }));

        const enabledItems = screen
          .getAllByRole('menuitem')
          .filter((item) => !item.disabled)
          .map(({ textContent }) => textContent);

        expect(enabledItems).toEqual(enabled);
      }
    );

    it('should show the forbidden bulk operation errors grouped by cluster', async () => {
      const clusters = clusterFactory.buildList(2);
      const [cluster1, cluster2] = clusters;
      const state = {
        ...cleanInitialState,
        clustersList: { clusters },
        runningOperations: {
          [CLUSTER_BULK_OPERATION_ID]: {
            operation: CLUSTER_MAINTENANCE_CHANGE,
            forbidden: true,
            errors: [
              {
                detail: 'error1',
                metadata: [],
                resource: {
                  id: cluster1.id,
                  label: cluster1.name,
                  type: 'cluster',
                },
              },
              {
                detail: 'error2',
                metadata: [],
                resource: {
                  id: cluster1.id,
                  label: cluster1.name,
                  type: 'cluster',
                },
              },
              {
                detail: 'error3',
                metadata: [],
                resource: {
                  id: cluster2.id,
                  label: cluster2.name,
                  type: 'cluster',
                },
              },
            ],
          },
        },
      };

      const [StatefulClustersList] = withState(
        <ClustersList operationsEnabled />,
        state
      );

      await act(async () => renderWithRouter(StatefulClustersList));

      const modal = screen.getByRole('dialog');
      expect(
        within(modal).getByText('Operation Forbidden')
      ).toBeInTheDocument();
      expect(
        within(modal).getByText(
          'Unable to run Cluster maintenance change operation. Some pre-requisites are not met.'
        )
      ).toBeInTheDocument();

      const link1 = within(modal).getByRole('link', { name: cluster1.name });
      const link2 = within(modal).getByRole('link', { name: cluster2.name });
      expect(link1).toHaveAttribute('href', `/clusters/${cluster1.id}`);
      expect(link2).toHaveAttribute('href', `/clusters/${cluster2.id}`);

      const expectedErrors1 = within(link1.nextElementSibling)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent);
      const expectedErrors2 = within(link2.nextElementSibling)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent);
      expect(expectedErrors1).toEqual(['error1', 'error2']);
      expect(expectedErrors2).toEqual(['error3']);
    });
  });
});
