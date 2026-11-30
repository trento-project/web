// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { capitalize } from 'lodash';
import { faker } from '@faker-js/faker';
import { screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

import {
  SAP_INSTANCE_START,
  SAP_INSTANCE_STOP,
  SAP_SYSTEM_START,
  SAP_SYSTEM_STOP,
  DATABASE_START,
  DATABASE_STOP,
} from '@lib/operations';

import { APPLICATION_TYPE, DATABASE_TYPE } from '@lib/model/sapSystems';
import { renderWithRouter } from '@lib/test-utils';

import userEvent from '@testing-library/user-event';

import {
  clusterFactory,
  hostFactory,
  sapSystemApplicationInstanceFactory,
  sapSystemFactory,
  sapSystemHealthDetailsFactory,
  databaseInstanceFactory,
  databaseFactory,
} from '@lib/test-utils/factories';

import {
  getDatabaseOperations,
  getDatabaseSiteOperations,
} from '@pages/DatabaseDetails/databaseOperations';

import { GenericSystemDetails } from './GenericSystemDetails';
import {
  getSapInstanceOperations,
  getSapSystemOperations,
} from './sapOperations';

expect.extend({
  toHaveMenuitem(operation, options) {
    const enabled = options?.enabled ?? false;
    let opItem;
    try {
      opItem = screen.getByRole('menuitem', { name: operation });
    } catch (error) {
      return {
        pass: false,
        message: () =>
          `Expected menuitem with name "${operation}" to be in the document, but was not found.`,
      };
    }
    const isEnabled = !opItem.hasAttribute('disabled');
    const pass = enabled ? isEnabled : !isEnabled;
    return {
      pass,
      message: () =>
        `Expected menuitem "${operation}" to be ${
          enabled ? 'enabled' : 'disabled'
        }, but it was ${isEnabled ? 'enabled' : 'disabled'}.`,
    };
  },

  toBeRunning(operation) {
    let opItem;
    try {
      opItem = screen.getByRole('menuitem', { name: operation });
    } catch (error) {
      return {
        pass: false,
        message: () =>
          `Expected menuitem with name "${operation}" to be in the document, but it was not found.`,
      };
    }

    const isDisabled = opItem.hasAttribute('disabled');
    if (!isDisabled) {
      return {
        pass: false,
        message: () =>
          `Expected menuitem "${operation}" to be disabled but it was enabled.`,
      };
    }

    const { queryByTestId } = within(opItem);
    const svgPresent = queryByTestId('eos-svg-component') !== null;
    if (!svgPresent) {
      return {
        pass: false,
        message: () =>
          `Expected menuitem "${operation}" to contain an element with testId "eos-svg-component", but none was found.`,
      };
    }

    return {
      pass: true,
      message: () =>
        `Expected menuitem "${operation}" not to be running (disabled with svg), but it was.`,
    };
  },
});

describe('GenericSystemDetails', () => {
  it('should render correctly', () => {
    const title = faker.string.uuid();
    const sapSystem = sapSystemFactory.build({
      ensa_version: 'ensa1',
      instances: sapSystemApplicationInstanceFactory.buildList(5),
      hosts: hostFactory.buildList(5),
      database_health: 'passing',
    });

    const { sid, application_instances: applicationInstances } = sapSystem;
    const { features } = applicationInstances[0];

    renderWithRouter(
      <GenericSystemDetails
        title={title}
        system={sapSystem}
        type={APPLICATION_TYPE}
      />
    );

    expect(
      screen.getByRole('heading', {
        name: title,
      })
    ).toBeVisible();
    expect(screen.getByRole('img', { name: /system health/i })).toBeVisible();

    expect(screen.getByText(sid)).toBeTruthy();
    expect(screen.getByText('ENSA1')).toBeTruthy();
    expect(screen.queryByText('System Replication')).not.toBeInTheDocument();
    features.split('|').forEach((role) => {
      expect(screen.queryAllByText(role)).toBeTruthy();
    });
    const databaseLink = screen.getByText('Database').nextSibling.firstChild;
    expect(databaseLink).toHaveTextContent(sapSystem.database_sid);
    expect(databaseLink).toHaveAttribute(
      'href',
      `/databases/${sapSystem.database_id}`
    );
    expect(
      within(screen.getByText('Database health').nextSibling).getByTestId(
        'eos-svg-component'
      )
    ).toHaveClass('fill-jungle-green-500');
    expect(screen.getByText('Tenant').nextSibling).toHaveTextContent(
      sapSystem.tenant
    );
  });

  it('should display health details tooltip on hover', async () => {
    const user = userEvent.setup();
    const title = faker.string.uuid();
    const healthDetails = sapSystemHealthDetailsFactory.build();
    const sapSystem = sapSystemFactory.build({
      health_details: healthDetails,
      hosts: hostFactory.buildList(2),
    });

    renderWithRouter(
      <GenericSystemDetails
        title={title}
        system={sapSystem}
        type={APPLICATION_TYPE}
      />
    );

    const healthIcon = screen.getByRole('img', { name: /system health/i });
    await user.hover(healthIcon);

    expect(
      screen.getByText(
        `Overall Instance Status: ${capitalize(healthDetails.instances_health.value)}`
      )
    ).toBeVisible();
    expect(
      screen.getByText(
        `Database Health: ${capitalize(healthDetails.database_health.value)}`
      )
    ).toBeVisible();
  });

  it('should not display health details tooltip on hover for database', async () => {
    const user = userEvent.setup();
    const title = faker.string.uuid();
    const database = databaseFactory.build({
      hosts: hostFactory.buildList(2),
    });

    renderWithRouter(
      <GenericSystemDetails
        title={title}
        system={database}
        type={DATABASE_TYPE}
      />
    );

    const healthIcon = screen.getByRole('img', { name: /system health/i });
    await user.hover(healthIcon);

    expect(
      screen.queryByText(/overall instance status/i)
    ).not.toBeInTheDocument();
  });

  it('should render a not found label if system is not there', () => {
    const title = faker.string.uuid();
    renderWithRouter(
      <GenericSystemDetails title={title} type={APPLICATION_TYPE} />
    );

    expect(screen.getByText('Not Found')).toBeTruthy();
  });

  it('should not render ENSA version if it is not available', () => {
    const sapSystem = sapSystemFactory.build({
      ensa_version: 'no_ensa',
      instances: sapSystemApplicationInstanceFactory.buildList(5),
    });

    sapSystem.hosts = hostFactory.buildList(5);

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        type={APPLICATION_TYPE}
      />
    );

    expect(screen.getByText('ENSA version').nextSibling).toHaveTextContent('-');
  });

  it.each([
    {
      type: 'ABAP',
      system: sapSystemFactory.build({
        instances: [
          sapSystemApplicationInstanceFactory.build({ features: 'ABAP' }),
        ],
        hosts: hostFactory.buildList(5),
      }),
    },
    {
      type: 'JAVA',
      system: sapSystemFactory.build({
        instances: [
          sapSystemApplicationInstanceFactory.build({ features: 'J2EE' }),
        ],
        hosts: hostFactory.buildList(5),
      }),
    },
    {
      type: 'ABAP+JAVA',
      system: sapSystemFactory.build({
        instances: [
          sapSystemApplicationInstanceFactory.build({ features: 'ABAP' }),
          sapSystemApplicationInstanceFactory.build({ features: 'J2EE' }),
        ],
        hosts: hostFactory.buildList(5),
      }),
    },
  ])('should render proper $type SAP system type', ({ type, system }) => {
    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={system}
        type={APPLICATION_TYPE}
      />
    );

    expect(screen.getByText('Type').nextSibling).toHaveTextContent(type);
  });

  it('should render proper HANA database type', () => {
    const database = databaseFactory.build({
      instances: databaseInstanceFactory.buildList(5),
      hosts: hostFactory.buildList(5),
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={database}
        type={DATABASE_TYPE}
      />
    );

    expect(screen.getByText('Type').nextSibling).toHaveTextContent(
      'HANA Database'
    );
  });

  it.each([
    { systemReplication: 'Primary', value: 'True', headerAvailable: true },
    { systemReplication: null, value: 'False', headerAvailable: false },
  ])(
    'should render System Replication as $value in a database type system',
    ({ systemReplication, value, headerAvailable }) => {
      const database = databaseFactory.build({
        instances: databaseInstanceFactory.buildList(5, {
          system_replication: systemReplication,
        }),
      });

      database.hosts = hostFactory.buildList(5);

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={database}
          type={DATABASE_TYPE}
          getSiteOperations={getDatabaseSiteOperations}
        />
      );

      expect(
        screen.getByText('System Replication').nextSibling
      ).toHaveTextContent(value);

      const siteTables = screen.getAllByRole('table');
      if (headerAvailable) {
        expect(siteTables[0].previousSibling).toBeTruthy();
      } else {
        expect(siteTables[0].previousSibling).toBeFalsy();
      }
    }
  );

  it('should render System Replication data values', () => {
    const database = databaseFactory.build({
      instances: [
        databaseInstanceFactory.build({
          system_replication: 'Primary',
          system_replication_site: 'Site1',
          system_replication_tier: 1,
          system_replication_status: 'ACTIVE',
        }),
        databaseInstanceFactory.build({
          system_replication: 'Secondary',
          system_replication_site: 'Site2',
          system_replication_tier: 2,
          system_replication_status: null,
          system_replication_source_site: 'Site1',
          system_replication_mode: 'sync',
          system_replication_operation_mode: 'logreplay',
        }),
      ],
    });

    database.hosts = hostFactory.buildList(5);

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={database}
        type={DATABASE_TYPE}
        getSiteOperations={getDatabaseSiteOperations}
      />
    );

    const siteTables = screen.getAllByRole('table');

    const instance1 = database.instances[0];
    const { getByText: getByTextSite1 } = within(siteTables[0].previousSibling);
    expect(getByTextSite1(instance1.system_replication_site)).toBeTruthy();
    expect(
      getByTextSite1(instance1.system_replication.toUpperCase())
    ).toBeTruthy();
    expect(getByTextSite1('Tier').nextSibling).toHaveTextContent(
      instance1.system_replication_tier.toString()
    );
    expect(getByTextSite1('Status').nextSibling).toHaveTextContent(
      instance1.system_replication_status
    );

    const instance2 = database.instances[1];
    const { getByText: getByTextSite2 } = within(siteTables[1].previousSibling);
    expect(getByTextSite2(instance2.system_replication_site)).toBeTruthy();
    expect(
      getByTextSite2(instance2.system_replication.toUpperCase())
    ).toBeTruthy();
    expect(getByTextSite2('Tier').nextSibling).toHaveTextContent(
      instance2.system_replication_tier.toString()
    );
    expect(getByTextSite2('Replicating').nextSibling).toHaveTextContent(
      instance2.system_replication_source_site
    );
    expect(getByTextSite2('Replication Mode').nextSibling).toHaveTextContent(
      instance2.system_replication_mode
    );
    expect(getByTextSite2('Operation Mode').nextSibling).toHaveTextContent(
      instance2.system_replication_operation_mode
    );
  });

  it('should render System Replication data with active instance data', () => {
    const database = databaseFactory.build({
      hosts: hostFactory.buildList(2),
      instances: [
        databaseInstanceFactory.build({
          system_replication: 'Primary',
          system_replication_site: 'Site1',
          system_replication_tier: 999,
          system_replication_status: 'STALE_STATUS',
          stale_at: faker.date.past().toISOString(),
        }),
        databaseInstanceFactory.build({
          system_replication: 'Primary',
          system_replication_site: 'Site1',
          system_replication_tier: 1,
          system_replication_status: 'ACTIVE',
          stale_at: null,
        }),
      ],
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={database}
        type={DATABASE_TYPE}
        getSiteOperations={getDatabaseSiteOperations}
      />
    );

    const siteTables = screen.getAllByRole('table');
    const { getByText } = within(siteTables[0].previousSibling);

    expect(siteTables[0].previousSibling).toHaveClass('bg-white');
    expect(getByText('Tier').nextSibling).toHaveTextContent('1');
    expect(getByText('Status').nextSibling).toHaveTextContent('ACTIVE');
  });

  it('should render System Replication data with newest stale instance data if all instances are stale', () => {
    const olderDate = new Date('2024-01-01T10:00:00Z');
    const newerDate = new Date('2024-01-02T10:00:00Z');

    const database = databaseFactory.build({
      hosts: hostFactory.buildList(2),
      instances: [
        databaseInstanceFactory.build({
          system_replication: 'Primary',
          system_replication_site: 'Site1',
          system_replication_tier: 1,
          system_replication_status: 'OLD_STATUS',
          stale_at: olderDate.toISOString(),
        }),
        databaseInstanceFactory.build({
          system_replication: 'Primary',
          system_replication_site: 'Site1',
          system_replication_tier: 2,
          system_replication_status: 'RECENT_STATUS',
          stale_at: newerDate.toISOString(),
        }),
      ],
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={database}
        type={DATABASE_TYPE}
        getSiteOperations={getDatabaseSiteOperations}
      />
    );

    const siteTables = screen.getAllByRole('table');
    const { getByText } = within(siteTables[0].previousSibling);

    expect(siteTables[0].previousSibling).toHaveClass('bg-gray-100');
    expect(getByText('Tier').nextSibling).toHaveTextContent('2');
    expect(getByText('Status').nextSibling).toHaveTextContent('RECENT_STATUS');
  });

  it('should render hosts table', () => {
    const cluster = clusterFactory.build({ type: 'hana_scale_up' });
    const host = hostFactory.build({ cluster });
    const sapSystem = sapSystemFactory.build({
      instances: sapSystemApplicationInstanceFactory.buildList(5),
      hosts: [host],
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        userAbilities={[{ name: 'all', resource: 'all' }]}
        cleanUpPermittedFor={[]}
        type={APPLICATION_TYPE}
      />
    );

    const heading = screen.getByRole('heading', { name: 'Hosts' });
    const section = heading.closest('div').nextSibling;
    const table = within(section).getByRole('table');
    const row = table.querySelector('tbody > tr');
    const hostLink = within(row).getByRole('link', { name: host.hostname });
    expect(hostLink).toHaveAttribute('href', `/hosts/${host.id}`);
    const clusterLink = within(row).getByRole('link', {
      name: cluster.name,
    });
    expect(clusterLink).toHaveAttribute('href', `/clusters/${cluster.id}`);
    expect(within(row).getByText(host.agent_version)).toBeInTheDocument();
  });

  it('should render a cleanup button and correct health icon when absent instances exist', () => {
    const sapSystem = sapSystemFactory.build({
      instances: sapSystemApplicationInstanceFactory.buildList(5),
    });

    sapSystem.instances[0].absent_at = faker.date.past().toISOString();
    sapSystem.hosts = hostFactory.buildList(5);

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        userAbilities={[{ name: 'all', resource: 'all' }]}
        cleanUpPermittedFor={['cleanup:application_instance']}
        type={APPLICATION_TYPE}
      />
    );

    expect(screen.queryByRole('button', { name: 'Clean up' })).toBeVisible();
    const [
      _mainHealth,
      _sapSystemIcon,
      _databaseHealth,
      _databaseIcon,
      health,
      _cleanUpIcon,
    ] = screen.getAllByTestId('eos-svg-component');
    expect(health).toHaveClass('fill-black');
  });

  it('should render stale system and instances', () => {
    const staleAt = '2026-06-15T10:30:00Z';
    const userTimezone = 'America/New_York';
    const sapSystem = sapSystemFactory.build({
      stale_at: staleAt,
      instances: [
        sapSystemApplicationInstanceFactory.build(),
        sapSystemApplicationInstanceFactory.build({
          stale_at: faker.date.past().toISOString(),
        }),
        sapSystemApplicationInstanceFactory.build(),
      ],
      hosts: hostFactory.buildList(3),
    });

    renderWithRouter(
      <GenericSystemDetails
        title="SAP System Details"
        system={sapSystem}
        type={APPLICATION_TYPE}
        userTimezone={userTimezone}
      />
    );

    expect(
      screen.getByRole('heading', { name: 'SAP System Details' })
    ).toBeVisible();
    expect(
      screen.getByRole('alert', {
        name: /An agent in one of the SAP system hosts is not reporting since 15 Jun 2026, 06:30:00/,
      })
    ).toBeVisible();
    expect(screen.getByRole('img', { name: /system health/i })).toHaveAttribute(
      'data-stale'
    );

    const [layoutTable, _] = screen.getAllByRole('table');
    const rows = layoutTable.querySelectorAll('tbody > tr');

    expect(rows[0]).not.toHaveClass('bg-gray-100');
    expect(rows[1]).toHaveClass('bg-gray-100');
    expect(rows[2]).not.toHaveClass('bg-gray-100');
  });

  it('should render stale database in a SAP system details view', () => {
    const sapSystem = sapSystemFactory.build({
      database_stale_at: '2026-06-15T10:30:00Z',
      instances: [],
      hosts: [],
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        type={APPLICATION_TYPE}
      />
    );

    expect(
      within(screen.getByText('Database health').nextSibling).getAllByTestId(
        'eos-svg-component'
      ).length
    ).toBe(2);
  });

  it.each([
    {
      type: APPLICATION_TYPE,
      text: 'In the case of an ASCS instance',
    },
    {
      type: DATABASE_TYPE,
      text: 'In the case of the last database instance',
    },
  ])('should clean up an instance on request', async ({ type, text }) => {
    const user = userEvent.setup();
    const mockedCleanUp = jest.fn();

    const sapSystem = sapSystemFactory.build({
      instances: sapSystemApplicationInstanceFactory.buildList(2),
    });

    sapSystem.instances[0].absent_at = faker.date.past().toISOString();
    sapSystem.hosts = hostFactory.buildList(5);

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        type={type}
        userAbilities={[{ name: 'all', resource: 'all' }]}
        cleanUpPermittedFor={['cleanup:application_instance']}
        onInstanceCleanUp={mockedCleanUp}
      />
    );

    const cleanUpButton = screen.queryByRole('button', {
      name: 'Clean up',
    });
    await user.click(cleanUpButton);
    expect(
      screen.getByText(text, {
        exact: false,
      })
    ).toBeInTheDocument();

    const cleanUpModalButton = screen.getAllByRole('button', {
      name: 'Clean up',
    })[0];
    await user.click(cleanUpModalButton);
    expect(mockedCleanUp).toHaveBeenCalledWith(sapSystem.instances[0]);
  });

  it('should show instance operations', async () => {
    const user = userEvent.setup();

    const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });
    const sapSystem = sapSystemFactory.build({
      hosts,
      instances: [
        sapSystemApplicationInstanceFactory.build({
          status: 'green',
          host: hosts[0],
        }),
        sapSystemApplicationInstanceFactory.build({
          status: 'gray',
          host: hosts[0],
        }),
      ],
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        type={APPLICATION_TYPE}
        userAbilities={[{ name: 'all', resource: 'all' }]}
        cleanUpPermittedFor={[]}
        getInstanceOperations={getSapInstanceOperations}
        operationsEnabled
      />
    );

    const [layoutTable, _] = screen.getAllByRole('table');
    const { getAllByRole } = within(layoutTable);
    const [opButton1, opButton2] = getAllByRole('button');

    await user.click(opButton1);

    const startInstance1 = screen.getByRole('menuitem', {
      name: 'Start instance',
    });
    const stopInstance1 = screen.getByRole('menuitem', {
      name: 'Stop instance',
    });

    expect(startInstance1).toBeInTheDocument();
    expect(stopInstance1).toBeInTheDocument();
    expect(startInstance1).toBeDisabled();
    expect(stopInstance1).toBeEnabled();

    await user.click(opButton2);

    const startInstance2 = screen.getByRole('menuitem', {
      name: 'Start instance',
    });
    const stopInstance2 = screen.getByRole('menuitem', {
      name: 'Stop instance',
    });

    expect(startInstance2).toBeInTheDocument();
    expect(stopInstance2).toBeInTheDocument();
    expect(startInstance2).toBeEnabled();
    expect(stopInstance2).toBeDisabled();
  });

  it.each([
    {
      operation: 'Start system',
      enabled: true,
      status: 'gray',
    },
    {
      operation: 'Start system',
      enabled: false,
      status: 'green',
    },
    {
      operation: 'Stop system',
      enabled: true,
      status: 'green',
    },
    {
      operation: 'Stop system',
      enabled: false,
      status: 'gray',
    },
  ])(
    'should show SAP system operation $operation with enabled state as $enabled',
    async ({ operation, enabled, status }) => {
      const user = userEvent.setup();

      const hosts = hostFactory.buildList(5, { heartbeat: 'passing' });
      const system = sapSystemFactory.build({
        hosts,
        instances: sapSystemApplicationInstanceFactory.buildList(1, {
          status,
          host: hosts[0],
        }),
      });

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={system}
          type={APPLICATION_TYPE}
          userAbilities={[{ name: 'all', resource: 'all' }]}
          operationsEnabled
          getSystemOperations={getSapSystemOperations}
        />
      );

      await user.click(screen.getByRole('button', { name: 'Operations' }));

      expect(operation).toHaveMenuitem({ enabled });
    }
  );

  it.each([
    {
      operation: 'Start database',
      enabled: true,
      status: 'gray',
    },
    {
      operation: 'Start database',
      enabled: false,
      status: 'green',
    },
    {
      operation: 'Stop database',
      enabled: true,
      status: 'green',
    },
    {
      operation: 'Stop database',
      enabled: false,
      status: 'gray',
    },
  ])(
    'should show database operation $operation with enabled state as $enabled',
    async ({ operation, enabled, status }) => {
      const user = userEvent.setup();

      const hosts = hostFactory.buildList(5, { heartbeat: 'passing' });
      const database = databaseFactory.build({
        hosts,
        instances: databaseInstanceFactory.buildList(1, {
          status,
          host: hosts[0],
        }),
      });

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={database}
          type={DATABASE_TYPE}
          userAbilities={[{ name: 'all', resource: 'all' }]}
          operationsEnabled
          getSystemOperations={getDatabaseOperations}
          getSiteOperations={getDatabaseSiteOperations}
        />
      );

      await user.click(screen.getByRole('button', { name: 'Operations' }));

      expect(operation).toHaveMenuitem({ enabled });
    }
  );

  it.each([
    {
      operation: 'Start database',
      enabled: true,
      status: 'gray',
    },
    {
      operation: 'Start database',
      enabled: false,
      status: 'green',
    },
    {
      operation: 'Stop database',
      enabled: true,
      status: 'green',
    },
    {
      operation: 'Stop database',
      enabled: false,
      status: 'gray',
    },
  ])(
    'should show database site operation $operation with enabled state as $enabled',
    async ({ operation, enabled, status }) => {
      const user = userEvent.setup();

      const host1 = hostFactory.build({ heartbeat: 'passing' });
      const host2 = hostFactory.build({ heartbeat: 'passing' });
      const host3 = hostFactory.build({ heartbeat: 'critical' });

      const database = databaseFactory.build({
        hosts: [host1, host2, host3],
        instances: [
          databaseInstanceFactory.build({
            status,
            system_replication: 'Primary',
            system_replication_site: 'Site1',
            system_replication_tier: 1,
            host: host1,
          }),
          databaseInstanceFactory.build({
            system_replication: 'Secondary',
            system_replication_site: 'Site2',
            system_replication_tier: 2,
            host: host2,
          }),
          databaseInstanceFactory.build({
            system_replication: 'Secondary',
            system_replication_site: 'Site2',
            system_replication_tier: 2,
            host: host3,
          }),
        ],
      });

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={database}
          type={DATABASE_TYPE}
          userAbilities={[{ name: 'all', resource: 'all' }]}
          operationsEnabled
          getSystemOperations={getDatabaseOperations}
          getSiteOperations={getDatabaseSiteOperations}
        />
      );

      const siteTables = screen.getAllByRole('table');

      const { getByRole: getByRoleSite1 } = within(
        siteTables[0].previousSibling
      );
      const siteOpButton1 = getByRoleSite1('button');

      const { getByRole: getByRoleSite2 } = within(
        siteTables[1].previousSibling
      );
      const siteOpButton2 = getByRoleSite2('button');

      await user.click(siteOpButton1);

      expect(operation).toHaveMenuitem({ enabled });

      await user.click(siteOpButton2);

      const opItem2 = screen.getByRole('menuitem', {
        name: operation,
      });

      expect(opItem2).toBeInTheDocument();
    }
  );

  it.each([
    {
      operation: SAP_INSTANCE_START,
      menuItemText: 'Start instance',
      status: 'gray',
    },
    {
      operation: SAP_INSTANCE_STOP,
      menuItemText: 'Stop instance',
      status: 'green',
    },
  ])(
    'should show instance operation $operation in running state',
    async ({ operation, menuItemText, status }) => {
      const user = userEvent.setup();
      const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });
      const hostID = hosts[0].id;
      const instanceNumber = '00';

      const sapSystem = sapSystemFactory.build({
        hosts,
        instances: [
          sapSystemApplicationInstanceFactory.build({
            status,
            host_id: hostID,
            host: hosts[0],
            instance_number: instanceNumber,
          }),
        ],
      });

      const runningOperations = [
        { groupID: hostID, operation, metadata: { instanceNumber } },
      ];

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={sapSystem}
          type={APPLICATION_TYPE}
          userAbilities={[{ name: 'all', resource: 'all' }]}
          cleanUpPermittedFor={[]}
          runningOperations={runningOperations}
          getInstanceOperations={getSapInstanceOperations}
          operationsEnabled
        />
      );

      const [layoutTable, _] = screen.getAllByRole('table');
      const { getByRole } = within(layoutTable);
      const opButton = getByRole('button');

      await user.click(opButton);

      expect(menuItemText).toBeRunning(operation);
    }
  );

  it.each([
    {
      operation: SAP_SYSTEM_START,
      menuItemText: 'Start system',
      status: 'gray',
      type: APPLICATION_TYPE,
      getOperations: getSapSystemOperations,
    },
    {
      operation: SAP_SYSTEM_STOP,
      menuItemText: 'Stop system',
      status: 'green',
      type: APPLICATION_TYPE,
      getOperations: getSapSystemOperations,
    },
    {
      operation: DATABASE_START,
      menuItemText: 'Start database',
      status: 'gray',
      type: DATABASE_TYPE,
      getOperations: getDatabaseOperations,
    },
    {
      operation: DATABASE_STOP,
      menuItemText: 'Stop database',
      status: 'green',
      type: DATABASE_TYPE,
      getOperations: getDatabaseOperations,
    },
  ])(
    'should show system/database operation $operation in running state',
    async ({ operation, menuItemText, status, type, getOperations }) => {
      const user = userEvent.setup();
      const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });

      const sapSystem = sapSystemFactory.build({
        hosts,
        instances: [
          sapSystemApplicationInstanceFactory.build({
            status,
            host: hosts[0],
          }),
        ],
      });

      const runningOperations = [{ groupID: sapSystem.id, operation }];

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={sapSystem}
          type={type}
          userAbilities={[{ name: 'all', resource: 'all' }]}
          cleanUpPermittedFor={[]}
          runningOperations={runningOperations}
          getSystemOperations={getOperations}
          operationsEnabled
        />
      );

      await user.click(screen.getByRole('button', { name: 'Operations' }));

      expect(menuItemText).toBeRunning(operation);
    }
  );

  it.each([
    {
      operation: DATABASE_START,
      menuItemText: 'Start database',
      status: 'gray',
    },
    {
      operation: DATABASE_STOP,
      menuItemText: 'Stop database',
      status: 'green',
    },
  ])(
    'should show database site operation $operation in running state',
    async ({ operation, menuItemText, status }) => {
      const user = userEvent.setup();
      const hosts = hostFactory.buildList(2, { heartbeat: 'passing' });
      const site = 'Site1';

      const database = databaseFactory.build({
        hosts,
        instances: [
          databaseInstanceFactory.build({
            status,
            system_replication: 'Primary',
            system_replication_site: site,
            host: hosts[0],
          }),
          databaseInstanceFactory.build({
            status,
            system_replication: 'Secondary',
            system_replication_site: 'Site2',
            host: hosts[1],
          }),
        ],
      });

      const runningOperations = [
        {
          groupID: database.id,
          operation,
          metadata: { params: { site } },
        },
      ];

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={database}
          type={DATABASE_TYPE}
          userAbilities={[{ name: 'all', resource: 'all' }]}
          cleanUpPermittedFor={[]}
          runningOperations={runningOperations}
          getSiteOperations={getDatabaseSiteOperations}
          operationsEnabled
        />
      );

      const siteTables = screen.getAllByRole('table');

      const { getByRole: getByRoleSite1 } = within(
        siteTables[0].previousSibling
      );
      const siteOpButton1 = getByRoleSite1('button');

      const { getByRole: getByRoleSite2 } = within(
        siteTables[1].previousSibling
      );
      const siteOpButton2 = getByRoleSite2('button');

      await user.click(siteOpButton1);
      expect(menuItemText).toBeRunning(operation);

      await user.click(siteOpButton2);
      expect(menuItemText).toHaveMenuitem({ enabled: false });
    }
  );

  it.each([
    { index: 0, scenario: 'an operation in the same host' },
    { index: 1, scenario: 'system operation' },
  ])(
    'should disable instance operations if a $scenario is running',
    async ({ index }) => {
      const user = userEvent.setup();
      const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });
      const hostID = hosts[0].id;
      const sapSystemID = faker.string.uuid();

      const sapSystem = sapSystemFactory.build({
        id: sapSystemID,
        hosts,
        instances: [
          sapSystemApplicationInstanceFactory.build({
            host_id: hostID,
            sap_system_id: sapSystemID,
            status: 'green',
            host: hosts[0],
          }),
        ],
      });

      // use hostID and sapSystemID as group ID to test disabled both scenarios
      const groupID = index === 0 ? hostID : sapSystemID;
      const runningOperations = [{ groupID, operation: SAP_SYSTEM_START }];

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={sapSystem}
          type={APPLICATION_TYPE}
          userAbilities={[{ name: 'all', resource: 'all' }]}
          cleanUpPermittedFor={[]}
          runningOperations={runningOperations}
          getInstanceOperations={getSapInstanceOperations}
          getSystemOperations={getSapSystemOperations}
          operationsEnabled
        />
      );

      const [layoutTable, _] = screen.getAllByRole('table');
      const { getByRole } = within(layoutTable);
      const opButton = getByRole('button');

      await user.click(opButton);

      expect('Start instance').toHaveMenuitem({ enabled: false });
      expect('Stop instance').toHaveMenuitem({ enabled: false });
    }
  );

  it('should disable systems operations if an instance operation is running', async () => {
    const user = userEvent.setup();
    const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });
    const hostID = hosts[0].id;

    const sapSystem = sapSystemFactory.build({
      hosts,
      instances: [
        sapSystemApplicationInstanceFactory.build({
          status: 'gray',
          host_id: hostID,
          host: hosts[0],
        }),
      ],
    });

    const runningOperations = [
      { groupID: hostID, operation: SAP_INSTANCE_START },
    ];

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        type={APPLICATION_TYPE}
        userAbilities={[{ name: 'all', resource: 'all' }]}
        cleanUpPermittedFor={[]}
        runningOperations={runningOperations}
        getInstanceOperations={getSapInstanceOperations}
        getSystemOperations={getSapSystemOperations}
        operationsEnabled
      />
    );

    const opButton = screen.getByRole('button', { name: 'Operations' });
    await user.click(opButton);

    expect('Start system').toHaveMenuitem({ enabled: false });
    expect('Stop system').toHaveMenuitem({ enabled: false });
  });

  it('should show forbidden operation modal', async () => {
    const user = userEvent.setup();
    const mockCleanForbiddenOperation = jest.fn();

    const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });
    const hostID = hosts[0].id;

    const sapSystem = sapSystemFactory.build({
      hosts,
      instances: [
        sapSystemApplicationInstanceFactory.build({
          host_id: hostID,
          host: hosts[0],
        }),
      ],
    });

    const forbiddenOperation = SAP_INSTANCE_START;
    const runningOperations = [
      {
        groupID: hostID,
        operation: forbiddenOperation,
        forbidden: true,
        errors: [{ detail: 'error1' }, { detail: 'error2' }],
      },
    ];

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        type={APPLICATION_TYPE}
        userAbilities={[{ name: 'all', resource: 'all' }]}
        cleanUpPermittedFor={[]}
        runningOperations={runningOperations}
        onCleanForbiddenOperation={mockCleanForbiddenOperation}
        getInstanceOperations={getSapInstanceOperations}
        operationsEnabled
      />
    );

    expect(screen.getByText('Operation Forbidden')).toBeInTheDocument();
    expect(
      screen.getByText('SAP instance start', { exact: false })
    ).toBeInTheDocument();
    expect(screen.getByText('error1')).toBeInTheDocument();
    expect(screen.getByText('error2')).toBeInTheDocument();

    const closeButton = screen.getByRole('button', {
      name: 'Close',
    });
    await user.click(closeButton);
    expect(mockCleanForbiddenOperation).toHaveBeenCalled();
  });

  it('should disable instance operations if the host heartbeat is not passing', async () => {
    const user = userEvent.setup();

    const hosts = hostFactory.buildList(1, { heartbeat: 'critical' });
    const sapSystem = sapSystemFactory.build({
      hosts,
      instances: sapSystemApplicationInstanceFactory.buildList(1, {
        host: hosts[0],
      }),
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        type={APPLICATION_TYPE}
        cleanUpPermittedFor={[]}
        getInstanceOperations={getSapInstanceOperations}
        operationsEnabled
      />
    );

    const [layoutTable, _] = screen.getAllByRole('table');
    const { getByRole } = within(layoutTable);
    const opButton = getByRole('button');

    await user.hover(opButton);
    expect(
      screen.queryByText('Trento agent is not currently running in the host')
    ).toBeInTheDocument();
  });

  it('should disable SAP system operations if all the hosts heartbeat is not passing', async () => {
    const user = userEvent.setup();

    const hosts = hostFactory.buildList(2, { heartbeat: 'critical' });
    const sapSystem = sapSystemFactory.build({
      hosts,
      instances: sapSystemApplicationInstanceFactory.buildList(1, {
        host: hosts[0],
      }),
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={sapSystem}
        type={APPLICATION_TYPE}
        cleanUpPermittedFor={[]}
        getInstanceOperations={getSapInstanceOperations}
        operationsEnabled
      />
    );

    const operationsButton = screen.getByRole('button', {
      name: 'Operations',
    });

    await user.hover(operationsButton);
    expect(
      screen.queryByText(
        'Trento agent is not currently running in any of the hosts in the SAP system'
      )
    ).toBeInTheDocument();
  });

  it('should disable database operations if all the hosts heartbeat in a site is not passing', async () => {
    const user = userEvent.setup();

    const host1 = hostFactory.build({ heartbeat: 'critical' });
    const host2 = hostFactory.build({ heartbeat: 'passing' });
    const database = databaseFactory.build({
      hosts: [host1, host2],
      instances: [
        databaseInstanceFactory.build({
          host: host1,
          system_replication_site: 'Site1',
        }),
        databaseInstanceFactory.build({
          host: host2,
          system_replication_site: 'Site2',
        }),
      ],
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={database}
        type={DATABASE_TYPE}
        cleanUpPermittedFor={[]}
        getSiteOperations={getDatabaseSiteOperations}
        operationsEnabled
      />
    );

    const operationsButton = screen.getByRole('button', {
      name: 'Operations',
    });

    await user.hover(operationsButton);
    expect(
      screen.queryByText(
        'Trento agent is not currently running in any of the hosts of some database site'
      )
    ).toBeInTheDocument();
  });

  it('should disable database site operations if all the hosts in the site heartbeat is not passing', async () => {
    const user = userEvent.setup();

    const hosts = hostFactory.buildList(1, { heartbeat: 'critical' });
    const database = databaseFactory.build({
      hosts,
      instances: databaseInstanceFactory.buildList(1, {
        host: hosts[0],
        system_replication: 'Primary',
      }),
    });

    renderWithRouter(
      <GenericSystemDetails
        title={faker.string.uuid()}
        system={database}
        type={DATABASE_TYPE}
        cleanUpPermittedFor={[]}
        getSiteOperations={getDatabaseSiteOperations}
        operationsEnabled
      />
    );

    const siteTables = screen.getAllByRole('table');

    const { getByRole } = within(siteTables[0].previousSibling);
    const siteOpButton1 = getByRole('button');
    await user.hover(siteOpButton1);
    expect(
      screen.queryByText(
        'Trento agent is not currently running in any of the hosts in the database site'
      )
    ).toBeInTheDocument();
  });

  describe('forbidden actions', () => {
    it('should forbid instance cleanup', async () => {
      const user = userEvent.setup();
      const mockedCleanUp = jest.fn();

      const hosts = hostFactory.buildList(5, { heartbeat: 'passing' });
      const sapSystem = sapSystemFactory.build({
        hosts,
        instances: sapSystemApplicationInstanceFactory.buildList(2, {
          host: hosts[0],
        }),
      });

      sapSystem.instances[0].absent_at = faker.date.past().toISOString();

      renderWithRouter(
        <GenericSystemDetails
          title={faker.string.uuid()}
          system={sapSystem}
          type={APPLICATION_TYPE}
          userAbilities={[]}
          cleanUpPermittedFor={['cleanup:application_instance']}
          onInstanceCleanUp={mockedCleanUp}
        />
      );

      const cleanUpButton = screen.getByText('Clean up').closest('button');

      expect(cleanUpButton).toBeDisabled();

      await user.click(cleanUpButton);

      await user.hover(cleanUpButton);

      expect(
        screen.queryByText('You are not authorized for this action')
      ).toBeVisible();
    });

    it.each([
      {
        forbidden: true,
        operation: SAP_INSTANCE_START,
        label: 'Start instance',
        abilities: [],
        status: 'gray',
      },
      {
        forbidden: false,
        operation: SAP_INSTANCE_START,
        label: 'Start instance',
        abilities: [{ name: 'start', resource: 'application_instance' }],
        status: 'gray',
      },
      {
        forbidden: true,
        operation: SAP_INSTANCE_STOP,
        label: 'Stop instance',
        abilities: [],
        status: 'green',
      },
      {
        forbidden: false,
        operation: SAP_INSTANCE_STOP,
        label: 'Stop instance',
        abilities: [{ name: 'stop', resource: 'application_instance' }],
        status: 'green',
      },
    ])(
      'should forbid/authorize instance operation $operation',
      async ({ forbidden, label, abilities, status }) => {
        const user = userEvent.setup();

        const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });
        const sapSystem = sapSystemFactory.build({
          hosts,
          instances: sapSystemApplicationInstanceFactory.buildList(1, {
            status,
            host: hosts[0],
          }),
        });

        renderWithRouter(
          <GenericSystemDetails
            title={faker.string.uuid()}
            system={sapSystem}
            type={APPLICATION_TYPE}
            userAbilities={abilities}
            cleanUpPermittedFor={[]}
            getInstanceOperations={getSapInstanceOperations}
            operationsEnabled
          />
        );

        const [layoutTable, _] = screen.getAllByRole('table');
        const { getByRole } = within(layoutTable);
        const opButton = getByRole('button');

        await user.click(opButton);

        expect(label).toHaveMenuitem({ enabled: !forbidden });
      }
    );

    it.each([
      {
        forbidden: true,
        operation: SAP_SYSTEM_START,
        label: 'Start system',
        abilities: [],
        status: 'gray',
        type: APPLICATION_TYPE,
        getOperations: getSapSystemOperations,
      },
      {
        forbidden: false,
        operation: SAP_SYSTEM_START,
        label: 'Start system',
        abilities: [{ name: 'start', resource: 'sap_system' }],
        status: 'gray',
        type: APPLICATION_TYPE,
        getOperations: getSapSystemOperations,
      },
      {
        forbidden: true,
        operation: SAP_SYSTEM_STOP,
        label: 'Stop system',
        abilities: [],
        status: 'green',
        type: APPLICATION_TYPE,
        getOperations: getSapSystemOperations,
      },
      {
        forbidden: false,
        operation: SAP_SYSTEM_STOP,
        label: 'Stop system',
        abilities: [{ name: 'stop', resource: 'sap_system' }],
        status: 'green',
        type: APPLICATION_TYPE,
        getOperations: getSapSystemOperations,
      },
      {
        forbidden: true,
        operation: DATABASE_START,
        label: 'Start database',
        abilities: [],
        status: 'gray',
        type: DATABASE_TYPE,
        getOperations: getDatabaseOperations,
      },
      {
        forbidden: false,
        operation: DATABASE_START,
        label: 'Start database',
        abilities: [{ name: 'start', resource: 'database' }],
        status: 'gray',
        type: DATABASE_TYPE,
        getOperations: getDatabaseOperations,
      },
      {
        forbidden: true,
        operation: DATABASE_STOP,
        label: 'Stop database',
        abilities: [],
        status: 'green',
        type: DATABASE_TYPE,
        getOperations: getDatabaseOperations,
      },
      {
        forbidden: false,
        operation: DATABASE_STOP,
        label: 'Stop database',
        abilities: [{ name: 'stop', resource: 'database' }],
        status: 'green',
        type: DATABASE_TYPE,
        getOperations: getDatabaseOperations,
      },
    ])(
      'should forbid/authorize system/database operation $operation',
      async ({ forbidden, label, abilities, status, type, getOperations }) => {
        const user = userEvent.setup();

        const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });
        // reusing a sap system for a database test, they have the same attributes
        const sapSystem = sapSystemFactory.build({
          hosts,
          instances: sapSystemApplicationInstanceFactory.buildList(1, {
            status,
            host: hosts[0],
          }),
        });

        renderWithRouter(
          <GenericSystemDetails
            title={faker.string.uuid()}
            system={sapSystem}
            type={type}
            userAbilities={abilities}
            cleanUpPermittedFor={[]}
            operationsEnabled
            getSystemOperations={getOperations}
          />
        );

        await user.click(screen.getByRole('button', { name: 'Operations' }));

        expect(label).toHaveMenuitem({ enabled: !forbidden });
      }
    );

    it.each([
      {
        forbidden: true,
        operation: DATABASE_START,
        label: 'Start database',
        abilities: [],
        status: 'gray',
      },
      {
        forbidden: false,
        operation: DATABASE_START,
        label: 'Start database',
        abilities: [{ name: 'start', resource: 'database' }],
        status: 'gray',
      },
      {
        forbidden: true,
        operation: DATABASE_STOP,
        label: 'Stop database',
        abilities: [],
        status: 'green',
      },
      {
        forbidden: false,
        operation: DATABASE_STOP,
        label: 'Stop database',
        abilities: [{ name: 'stop', resource: 'database' }],
        status: 'green',
      },
    ])(
      'should forbid/authorize database site operation $operation',
      async ({ forbidden, label, abilities, status }) => {
        const user = userEvent.setup();

        const hosts = hostFactory.buildList(1, { heartbeat: 'passing' });
        const database = databaseFactory.build({
          hosts,
          instances: databaseInstanceFactory.buildList(1, {
            status,
            system_replication: 'Primary',
            system_replication_site: 'Site1',
            host: hosts[0],
          }),
        });

        renderWithRouter(
          <GenericSystemDetails
            title={faker.string.uuid()}
            system={database}
            type={DATABASE_TYPE}
            userAbilities={abilities}
            cleanUpPermittedFor={[]}
            operationsEnabled
            getSiteOperations={getDatabaseSiteOperations}
          />
        );

        const siteTables = screen.getAllByRole('table');

        const { getByRole } = within(siteTables[0].previousSibling);
        const siteOpButton = getByRole('button');
        await user.click(siteOpButton);

        expect(label).toHaveMenuitem({ enabled: !forbidden });
      }
    );
  });
});

describe('GenericSystemDetails topology', () => {
  const renderDetails = (props = {}) =>
    renderWithRouter(
      <GenericSystemDetails
        title="SAP System Details"
        system={sapSystemFactory.build({
          instances: sapSystemApplicationInstanceFactory.buildList(2),
          hosts: hostFactory.buildList(2),
        })}
        type={APPLICATION_TYPE}
        {...props}
      />
    );

  it('shows the topology section above the layout', () => {
    renderDetails({ topology: <div>topology content</div> });

    const topology = screen.getByRole('heading', { name: 'Topology' });
    const layout = screen.getByRole('heading', { name: 'Layout' });

    expect(screen.getByText('topology content')).toBeInTheDocument();
    expect(
      topology.compareDocumentPosition(layout) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('clips the topology to the rounded corners of its card', () => {
    renderDetails({ topology: <div>topology content</div> });

    expect(screen.getByText('topology content').parentElement).toHaveClass(
      'rounded-lg',
      'overflow-hidden'
    );
  });

  it('draws the topology section as a card like the other sections', () => {
    renderDetails({ topology: <div>topology content</div> });

    expect(screen.getByText('topology content').parentElement).toHaveClass(
      'bg-white',
      'shadow',
      'rounded-lg'
    );
  });

  it('has no topology section without the prop', () => {
    renderDetails();

    expect(
      screen.queryByRole('heading', { name: 'Topology' })
    ).not.toBeInTheDocument();
  });
});
