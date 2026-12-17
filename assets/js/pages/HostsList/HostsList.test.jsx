// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { noop } from 'lodash';
import { Link } from 'react-router';
import { act, screen, waitFor, within } from '@testing-library/react';
import { faker } from '@faker-js/faker';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import {
  adminUser,
  databaseInstanceFactory,
  hostFactory,
  sapSystemApplicationInstanceFactory,
  generateSid,
} from '@lib/test-utils/factories';

import {
  renderWithRouter,
  withDefaultState,
  withState,
  defaultInitialState,
} from '@lib/test-utils';

import { filterTable, clearFilter } from '@lib/test-utils/table';
import { readViewSetting, writeViewSetting } from '@lib/viewSettings';
import {
  waiveOperationDisclaimer,
  HOST_REBOOT,
  SAPTUNE_SOLUTION,
} from '@lib/operations';
import {
  HOST_BULK_OPERATION_ID,
  bulkOperationRequested,
} from '@state/runningOperations';

import HostsList from './HostsList';

describe('HostsLists component', () => {
  beforeEach(() => {
    // Restore filter settings
    window.sessionStorage.clear();
  });

  describe('list content', () => {
    [
      {
        host: 'vmhdbdev01',
        ip: '10.100.1.11/2410.100.1.13/24',
        provider: 'Azure',
        cluster: 'hana_cluster_1',
        sid: 'HDD',
        instanceID: 'f534a4ad-cef7-5234-b196-e67082ffb50c',
        systemType: 'databases',
        version: '1.1.0+git.dev17.1660137228.fe5ba8a',
      },
      {
        host: 'vmnwqas03',
        ip: '10.90.1.27/2410.90.1.23/32',
        provider: '',
        cluster: '',
        sid: 'NWQ',
        instanceID: 'cd52e571-c897-5bba-b0f9-e155ceca1fff',
        systemType: 'sap_systems',
        version: '1.1.0+git.dev17.1660137228.fe5ba8a',
      },
    ].forEach(
      ({
        host,
        ip,
        provider,
        cluster,
        sid,
        instanceID,
        systemType,
        version,
      }) => {
        it(`should show the correct values in the hosts list for host ${host}`, () => {
          const [StatefulHostsList] = withDefaultState(<HostsList />);
          const params = { route: `/hosts?hostname=${host}` };
          renderWithRouter(StatefulHostsList, params);
          const table = screen.getByRole('table');
          expect(table.querySelector('td:nth-child(2)')).toHaveTextContent(
            host
          );
          expect(table.querySelector('td:nth-child(3)')).toHaveTextContent(ip);
          expect(table.querySelector('td:nth-child(4)')).toHaveTextContent(
            provider
          );
          expect(table.querySelector('td:nth-child(5)')).toHaveTextContent(
            cluster
          );
          expect(table.querySelector('td:nth-child(6)')).toHaveTextContent(sid);
          expect(
            table.querySelector('td:nth-child(6) > span a')
          ).toHaveAttribute('href', `/${systemType}/${instanceID}`);
          expect(table.querySelector('td:nth-child(7)')).toHaveTextContent(
            version
          );
        });
      }
    );

    it('should show a warning state if the agent version is not compatible', async () => {
      const user = userEvent.setup();

      const host1 = hostFactory.build({ agent_version: '1.0.0' });
      const host2 = hostFactory.build({ agent_version: '2.0.0' });
      const state = {
        ...defaultInitialState,
        hostsList: {
          hosts: [].concat(host1, host2),
        },
        user: { abilities: [{ name: 'all', resource: 'all' }] },
      };

      const [StatefulHostsList] = withState(<HostsList />, state);

      renderWithRouter(StatefulHostsList);
      const table = screen.getByRole('table');
      const host1VersionCell = table.querySelector(
        'tr:nth-child(1) > td:nth-child(7)'
      );
      expect(host1VersionCell).toHaveTextContent('1.0.0');
      const icon1 = host1VersionCell.querySelector(
        "[data-testid='eos-svg-component']"
      );
      expect(icon1.classList.toString()).toContain('fill-yellow-800');

      const host2VersionCell = table.querySelector(
        'tr:nth-child(2) > td:nth-child(7)'
      );
      expect(host2VersionCell).toHaveTextContent('2.0.0');
      expect(
        host2VersionCell.querySelector("[data-testid='eos-svg-component']")
      ).toBeNull();

      await act(async () => user.hover(icon1));

      await waitFor(() =>
        expect(
          screen.queryByText(
            'The Agent version is outdated, some features might not work properly. It is advised to keep the Agents up to date with the Server.'
          )
        ).toBeVisible()
      );
    });

    it('should show only unique SIDs', async () => {
      const host = hostFactory.build();
      const duplicatedSID = generateSid();
      const id = faker.string.uuid();
      const applicationInstances =
        sapSystemApplicationInstanceFactory.buildList(2, {
          sap_system_id: id,
          sid: duplicatedSID,
          host_id: host.id,
        });
      const databaseInstances = databaseInstanceFactory.buildList(2, {
        database_id: id,
        host_id: host.id,
        sid: duplicatedSID,
      });
      const state = {
        ...defaultInitialState,
        hostsList: {
          hosts: [host],
        },
        sapSystemsList: { applicationInstances },
        databasesList: { databaseInstances },
      };
      const [StatefulHostsList] = withState(<HostsList />, state);
      renderWithRouter(StatefulHostsList);
      expect(screen.getAllByText(duplicatedSID).length).toBe(1);
    });

    it('should show stale hosts with correct styling', async () => {
      const staleDate = faker.date.past();
      const state = {
        user: adminUser.build(),
        hostsList: {
          hosts: [
            hostFactory.build({ heartbeat: 'critical', stale_at: staleDate }),
            hostFactory.build({ heartbeat: 'passing', stale_at: null }),
          ],
        },
      };

      const [HostsListWithState] = withState(<HostsList />, state, true);

      renderWithRouter(HostsListWithState);

      const rows = screen.getByRole('table').querySelectorAll('tbody > tr');
      expect(rows[0]).toHaveClass('bg-gray-100');
      expect(rows[1]).not.toHaveClass('bg-gray-100');

      expect(
        within(rows[0]).getByRole('img', { name: /health/i })
      ).toHaveAttribute('data-stale');

      expect(
        within(rows[1]).getByRole('img', { name: /health/i })
      ).not.toHaveAttribute('data-stale');
    });
  });

  describe('deregistration', () => {
    it('should show the clean up button when the host is deregisterable', () => {
      const host1 = hostFactory.build({ deregisterable: true });
      const host2 = hostFactory.build({ deregisterable: false });
      const state = {
        ...defaultInitialState,
        hostsList: {
          hosts: [].concat(host1, host2),
        },
        user: { abilities: [{ name: 'all', resource: 'all' }] },
      };

      const [StatefulHostsList] = withState(<HostsList />, state);

      renderWithRouter(StatefulHostsList);
      const table = screen.getByRole('table');
      const cleanUpCell1 = table.querySelector(
        'tr:nth-child(1) > td:nth-child(9)'
      );
      const cleanUpCell2 = table.querySelector(
        'tr:nth-child(2) > td:nth-child(9)'
      );
      expect(cleanUpCell1).toHaveTextContent('Clean up');
      expect(cleanUpCell2).not.toHaveTextContent('Clean up');
    });

    it('should show the host in deregistering state', () => {
      const host = hostFactory.build({
        deregisterable: true,
        deregistering: true,
      });
      const state = {
        ...defaultInitialState,
        hostsList: {
          hosts: [host],
        },
        user: { abilities: [{ name: 'all', resource: 'all' }] },
      };

      const [StatefulHostsList] = withState(<HostsList />, state);

      renderWithRouter(StatefulHostsList);
      expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    });

    it('should request a deregistration when the clean up button in the modal is clicked', async () => {
      const user = userEvent.setup();

      const host = hostFactory.build({ deregisterable: true });
      const state = {
        ...defaultInitialState,
        hostsList: {
          hosts: [host],
        },
        user: { abilities: [{ name: 'all', resource: 'all' }] },
      };

      const [StatefulHostsList, store] = withState(<HostsList />, state);

      renderWithRouter(StatefulHostsList);

      const table = screen.getByRole('table');
      const cleanUpButton = table.querySelector(
        'tr:nth-child(1) > td:nth-child(9) > button'
      );

      await user.click(cleanUpButton);

      expect(
        screen.getByText(
          `Clean up data discovered by agent on host ${host.hostname}`
        )
      ).toBeInTheDocument();

      const cleanUpModalButton = screen.getAllByRole('button', {
        name: 'Clean up',
      })[0];

      await user.click(cleanUpModalButton);

      const actions = store.getActions();
      const expectedActions = [
        {
          type: 'DEREGISTER_HOST',
          payload: expect.objectContaining({
            id: host.id,
            hostname: host.hostname,
          }),
        },
      ];
      expect(actions).toEqual(expect.arrayContaining(expectedActions));
    });

    it('should forbid cleaning up a host', async () => {
      const user = userEvent.setup();

      const host = hostFactory.build({ deregisterable: true });
      const state = {
        ...defaultInitialState,
        hostsList: {
          hosts: [host],
        },
        user: { abilities: [] },
      };

      const [StatefulHostsList] = withState(<HostsList />, state);

      renderWithRouter(StatefulHostsList);

      const cleanUpButton = screen.getByText('Clean up').closest('button');

      expect(cleanUpButton).toBeDisabled();

      await user.click(cleanUpButton);

      await user.hover(cleanUpButton);

      expect(
        screen.queryByText('You are not authorized for this action')
      ).toBeVisible();
    });
  });

  describe('filtering', () => {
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
        databases: [],
        databaseInstances: [],
      },
      user: { abilities: [{ name: 'all', resource: 'all' }] },
    };

    const scenarios = [
      {
        filter: 'Health',
        options: ['unknown', 'passing', 'critical'],
        state: {
          ...cleanInitialState,
          hostsList: {
            hosts: [].concat(
              hostFactory.buildList(2, { health: 'unknown' }),
              hostFactory.buildList(2, { health: 'passing' }),
              hostFactory.buildList(2, { health: 'critical' })
            ),
          },
        },
        expectedRows: 2,
      },
      {
        filter: 'Hostname',
        options: ['host1', 'host2'],
        state: {
          ...cleanInitialState,
          hostsList: {
            hosts: [].concat(
              hostFactory.buildList(4),
              hostFactory.buildList(1, { hostname: 'host1' }),
              hostFactory.buildList(1, { hostname: 'host2' })
            ),
          },
        },
        expectedRows: 1,
      },
      {
        filter: 'SID',
        options: ['PRD', 'QAS'],
        state: {
          ...cleanInitialState,
          hostsList: {
            hosts: [].concat(
              hostFactory.buildList(4),
              hostFactory.buildList(1, { id: 'host1' }),
              hostFactory.buildList(1, { id: 'host2' }),
              hostFactory.buildList(1, { id: 'host3' }),
              hostFactory.buildList(1, { id: 'host4' })
            ),
          },
          sapSystemsList: {
            applicationInstances: [
              sapSystemApplicationInstanceFactory.build({
                sid: 'PRD',
                host_id: 'host1',
              }),
              sapSystemApplicationInstanceFactory.build({
                sid: 'QAS',
                host_id: 'host3',
              }),
            ],
          },
          databasesList: {
            databaseInstances: [
              databaseInstanceFactory.build({ sid: 'PRD', host_id: 'host2' }),
              databaseInstanceFactory.build({ sid: 'QAS', host_id: 'host4' }),
            ],
          },
        },
        expectedRows: 2,
      },
      {
        filter: 'Tags',
        options: ['Tag1', 'Tag2'],
        state: {
          ...cleanInitialState,
          hostsList: {
            hosts: [].concat(
              hostFactory.buildList(2),
              hostFactory.buildList(2, { tags: [{ value: 'Tag1' }] }),
              hostFactory.buildList(2, { tags: [{ value: 'Tag2' }] })
            ),
          },
        },
        expectedRows: 2,
      },
      {
        filter: 'Agent version',
        options: ['1.0.0', '2.0.0'],
        state: {
          ...cleanInitialState,
          hostsList: {
            hosts: [].concat(
              hostFactory.buildList(2, { agent_version: '1.0.0' }),
              hostFactory.buildList(2, { agent_version: '2.0.0' }),
              hostFactory.buildList(1, { agent_version: '2.1.0' })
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

        const [StatefulHostsList] = withState(<HostsList />, state);

        renderWithRouter(StatefulHostsList);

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

    it('should list agent version filter options sorted by semver ascending', async () => {
      const user = userEvent.setup();
      const state = {
        ...cleanInitialState,
        hostsList: {
          hosts: [].concat(
            hostFactory.buildList(1, { agent_version: '2.10.0' }),
            hostFactory.buildList(1, { agent_version: '1.0.0' }),
            hostFactory.buildList(1, { agent_version: '2.2.0' }),
            hostFactory.buildList(1, { agent_version: '0.9.0' })
          ),
        },
      };

      const [StatefulHostsList] = withState(<HostsList />, state);
      renderWithRouter(StatefulHostsList);

      await user.click(screen.getByTestId('filter-Agent version'));

      const optionsList = await screen.findByTestId(
        'filter-Agent version-options'
      );
      const options = await within(optionsList).findAllByRole('option', {
        hidden: true,
      });
      const labels = options.map((li) => li.textContent.trim());

      expect(labels).toEqual(['0.9.0', '1.0.0', '2.2.0', '2.10.0']);
    });

    it('should put the filters values in the query string when filters are selected', async () => {
      const user = userEvent.setup();

      const hosts = hostFactory.buildList(1, {
        id: 'host1',
        tags: [{ value: 'Tag1' }],
      });
      const sid = generateSid();
      const state = {
        ...cleanInitialState,
        hostsList: {
          hosts,
        },
        sapSystemsList: {
          applicationInstances: sapSystemApplicationInstanceFactory.buildList(
            1,
            { sid, host_id: 'host1' }
          ),
          databaseInstances: [],
        },
      };

      const { health, hostname, tags } = hosts[0];

      const [StatefulHostsList] = withState(<HostsList />, state);
      renderWithRouter(StatefulHostsList);

      const filters = [
        ['Health', health],
        ['Hostname', hostname],
        ['SID', sid],
        ['Tags', tags[0].value],
      ];

      for (const [filter, option] of filters) {
        await filterTable(user, filter, option);
      }

      await waitFor(() =>
        expect(window.location.search).toEqual(
          `?health=${health}&hostname=${hostname}&sid=${sid}&tags=${tags[0].value}`
        )
      );
    });

    it('should restore the stored filters when landing on a bare url', async () => {
      const hosts = [].concat(
        hostFactory.buildList(3, { health: 'critical' }),
        hostFactory.buildList(2, { health: 'passing' })
      );

      writeViewSetting('hosts', 'health=critical&itemsPerPage=20');

      const [StatefulHostsList] = withState(<HostsList />, {
        ...defaultInitialState,
        hostsList: { hosts },
      });
      renderWithRouter(StatefulHostsList, { route: '/hosts' });

      await waitFor(() => {
        const params = new URLSearchParams(window.location.search);

        expect(params.get('health')).toEqual('critical');
        expect(params.get('itemsPerPage')).toEqual('20');
      });

      expect(
        screen.getByRole('table').querySelectorAll('tbody > tr')
      ).toHaveLength(3);
    });

    it('should keep the filters when the view is entered again from the sidebar', async () => {
      const user = userEvent.setup();

      const hosts = [].concat(
        hostFactory.buildList(3, { health: 'critical' }),
        hostFactory.buildList(2, { health: 'passing' })
      );

      const [StatefulHostsList] = withState(<HostsList />, {
        ...defaultInitialState,
        hostsList: { hosts },
      });

      renderWithRouter(
        <>
          <Link to="/hosts">Hosts</Link>
          {StatefulHostsList}
        </>,
        { route: '/hosts?health=critical' }
      );

      await waitFor(() =>
        expect(readViewSetting('hosts')).toBe('health=critical')
      );

      await user.click(screen.getByRole('link', { name: 'Hosts' }));

      await waitFor(() => {
        const params = new URLSearchParams(window.location.search);

        expect(params.get('health')).toEqual('critical');
      });

      expect(readViewSetting('hosts')).toBe('health=critical');
      expect(
        screen.getByRole('table').querySelectorAll('tbody > tr')
      ).toHaveLength(3);
    });

    it('should let the filters in the url win over the stored ones', async () => {
      const hosts = [].concat(
        hostFactory.buildList(3, { health: 'critical' }),
        hostFactory.buildList(2, { health: 'passing' })
      );

      writeViewSetting('hosts', 'health=critical');

      const [StatefulHostsList] = withState(<HostsList />, {
        ...defaultInitialState,
        hostsList: { hosts },
      });
      renderWithRouter(StatefulHostsList, { route: '/hosts?health=passing' });

      await waitFor(() =>
        expect(
          screen.getByRole('table').querySelectorAll('tbody > tr')
        ).toHaveLength(2)
      );

      await waitFor(() =>
        expect(readViewSetting('hosts')).toEqual('health=passing')
      );
    });

    it('should store the selected filters', async () => {
      const user = userEvent.setup();
      const hosts = [].concat(
        hostFactory.buildList(3, { health: 'critical' }),
        hostFactory.buildList(2, { health: 'passing' })
      );

      const [StatefulHostsList] = withState(<HostsList />, {
        ...defaultInitialState,
        hostsList: { hosts },
      });
      renderWithRouter(StatefulHostsList, { route: '/hosts' });

      await filterTable(user, 'Health', 'critical');

      await waitFor(() =>
        expect(readViewSetting('hosts')).toEqual('health=critical')
      );
    });

    it('should store the selected items per page', async () => {
      const user = userEvent.setup();
      const hosts = hostFactory.buildList(3);

      const [StatefulHostsList] = withState(<HostsList />, {
        ...defaultInitialState,
        hostsList: { hosts },
      });
      renderWithRouter(StatefulHostsList, { route: '/hosts' });

      await user.click(screen.getByRole('combobox', { name: 'per-page' }));
      await user.click(screen.getByRole('option', { name: '50' }));

      await waitFor(() =>
        expect(readViewSetting('hosts')).toEqual('itemsPerPage=50')
      );
    });
  });

  describe('tag operations', () => {
    it('should disable tag creation and deletion if the user abilities are not compatible', async () => {
      const host1 = hostFactory.build({
        agent_version: '1.0.0',
        tags: [{ value: 'Tag1' }, { value: 'Tag2' }],
      });
      const state = {
        ...defaultInitialState,
        hostsList: {
          hosts: [host1],
        },
        user: {
          abilities: [{ name: 'all', resource: 'a_resource' }],
        },
      };

      const [StatefulHostsList] = withState(<HostsList />, state);

      renderWithRouter(StatefulHostsList);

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

  describe('bulk operations', () => {
    beforeAll(() => waiveOperationDisclaimer());

    it('should not allow selecting hosts when operations are disabled', () => {
      const hosts = hostFactory.buildList(2);
      const state = { ...defaultInitialState, hostsList: { hosts } };

      const [StatefulHostsList] = withState(
        <HostsList operationsEnabled={false} />,
        state
      );

      renderWithRouter(StatefulHostsList);

      expect(
        screen.queryByRole('checkbox', { name: 'Select row' })
      ).not.toBeInTheDocument();
    });

    it.each([
      {
        operation: 'Reboot host',
        title: 'Reboot host',
        expectedOperation: HOST_REBOOT,
        expectedParams: {},
        selectionItemFn: noop,
      },
      {
        operation: 'Apply/Change Saptune solution',
        title: 'Apply/Change Saptune solution',
        expectedOperation: SAPTUNE_SOLUTION,
        expectedParams: { solution_family: 'netweaver' },
        selectionItemFn: async (user) => {
          await user.click(
            screen.getByText('Select a Saptune solution family')
          );
          await user.click(
            screen.getByRole('option', { name: 'NetWeaver based solution' })
          );
        },
      },
    ])(
      'should list the selected hosts and request the $operation bulk operation',
      async ({
        operation,
        title,
        expectedOperation,
        expectedParams,
        selectionItemFn,
      }) => {
        const user = userEvent.setup();
        const hosts = hostFactory.buildList(3);
        const state = {
          ...defaultInitialState,
          hostsList: { hosts },
          user: {
            abilities: [{ name: 'all', resource: 'all' }],
          },
        };

        const [StatefulHostsList, store] = withState(
          <HostsList operationsEnabled />,
          state
        );

        renderWithRouter(StatefulHostsList);

        const firstRow = screen.getByText(hosts[0].hostname).closest('tr');
        await user.click(
          within(firstRow).getByRole('checkbox', { name: 'Select row' })
        );

        const thirdRow = screen.getByText(hosts[2].hostname).closest('tr');
        await user.click(
          within(thirdRow).getByRole('checkbox', { name: 'Select row' })
        );

        await user.click(screen.getByRole('button', { name: 'Operations' }));
        await user.click(screen.getByRole('menuitem', { name: operation }));

        const modal = screen.getByRole('dialog');
        expect(within(modal).getByText(title)).toBeInTheDocument();
        const resourceList = within(modal).getByRole('list', {
          name: 'resources',
        });
        expect(resourceList).toHaveTextContent(hosts[0].hostname);
        expect(resourceList).toHaveTextContent(hosts[2].hostname);
        expect(resourceList).not.toHaveTextContent(hosts[1].hostname);

        await selectionItemFn(user);
        await user.click(
          within(modal).getByRole('button', { name: 'Request' })
        );

        expect(store.getActions()).toEqual([
          bulkOperationRequested({
            bulkOperationID: HOST_BULK_OPERATION_ID,
            targetGroupIDs: [hosts[0].id, hosts[2].id],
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
        scenario: 'has the operation:all ability',
        abilities: [{ name: 'operation', resource: 'all' }],
        enabled: ['Reboot host', 'Apply/Change Saptune solution'],
      },
      {
        scenario: 'has the all:all ability',
        abilities: [{ name: 'all', resource: 'all' }],
        enabled: ['Reboot host', 'Apply/Change Saptune solution'],
      },
      {
        scenario: 'has the reboot host ability',
        abilities: [{ name: 'reboot', resource: 'host' }],
        enabled: ['Reboot host'],
      },
      {
        scenario: 'has the saptune solution apply and change host abilities',
        abilities: [
          { name: 'saptune_solution_apply', resource: 'host' },
          { name: 'saptune_solution_change', resource: 'host' },
        ],
        enabled: ['Apply/Change Saptune solution'],
      },
      {
        scenario: 'has only the saptune solution apply host ability',
        abilities: [{ name: 'saptune_solution_apply', resource: 'host' }],
        enabled: [],
      },
      {
        scenario: 'has only the saptune solution change host ability',
        abilities: [{ name: 'saptune_solution_change', resource: 'host' }],
        enabled: [],
      },
    ])(
      'should disable the operations the user is not authorized for when the user $scenario',
      async ({ abilities, enabled }) => {
        const user = userEvent.setup();
        const hosts = hostFactory.buildList(1);
        const state = {
          ...defaultInitialState,
          hostsList: { hosts },
          user: { abilities },
        };

        const [StatefulHostsList] = withState(
          <HostsList operationsEnabled />,
          state
        );

        renderWithRouter(StatefulHostsList);

        const row = screen.getByText(hosts[0].hostname).closest('tr');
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

    it('should show the forbidden bulk operation errors grouped by host', async () => {
      const hosts = hostFactory.buildList(2);
      const [host1, host2] = hosts;
      const state = {
        ...defaultInitialState,
        hostsList: { hosts },
        runningOperations: {
          [HOST_BULK_OPERATION_ID]: {
            operation: HOST_REBOOT,
            forbidden: true,
            errors: [
              {
                detail: 'error1',
                metadata: [],
                resource: { id: host1.id, label: host1.hostname, type: 'host' },
              },
              {
                detail: 'error2',
                metadata: [],
                resource: { id: host1.id, label: host1.hostname, type: 'host' },
              },
              {
                detail: 'error3',
                metadata: [],
                resource: { id: host2.id, label: host2.hostname, type: 'host' },
              },
            ],
          },
        },
      };

      const [StatefulHostsList] = withState(
        <HostsList operationsEnabled />,
        state
      );

      await act(async () => renderWithRouter(StatefulHostsList));

      const modal = screen.getByRole('dialog');
      expect(
        within(modal).getByText('Operation Forbidden')
      ).toBeInTheDocument();
      expect(
        within(modal).getByText(
          'Unable to run Reboot host operation. Some pre-requisites are not met.'
        )
      ).toBeInTheDocument();

      const link1 = within(modal).getByRole('link', { name: host1.hostname });
      const link2 = within(modal).getByRole('link', { name: host2.hostname });
      expect(link1).toHaveAttribute('href', `/hosts/${host1.id}`);
      expect(link2).toHaveAttribute('href', `/hosts/${host2.id}`);

      const renderedErrors1 = within(link1.nextElementSibling)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent);
      const renderedErrors2 = within(link2.nextElementSibling)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent);
      expect(renderedErrors1).toEqual(['error1', 'error2']);
      expect(renderedErrors2).toEqual(['error3']);
    });
  });
});
