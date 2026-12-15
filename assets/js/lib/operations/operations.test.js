// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { abilityFactory } from '@lib/test-utils/factories/users';
import { isPermittedAll } from '@lib/model/users';

import {
  buildBulkOperationRequestedMessage,
  createOperationPermission,
  isOperationPermitted,
  getOperationLabel,
  getOperationInternalName,
  getOperationResourceType,
  operationSucceeded,
  getOperationTitle,
  shouldShowOperationDisclaimer,
  STORAGE_OPERATION_DISCLAIMER_KEY,
  waiveOperationDisclaimer,
  resetOperationDisclaimer,
} from '.';

describe('operations', () => {
  it.each`
    operation                       | label
    ${'unknown'}                    | ${'unknown'}
    ${'saptune_solution_apply'}     | ${'Apply Saptune solution'}
    ${'saptune_solution_change'}    | ${'Change Saptune solution'}
    ${'saptune_solution'}           | ${'Apply/Change Saptune solution'}
    ${'cluster_maintenance_change'} | ${'Cluster maintenance change'}
    ${'cluster_resource_refresh'}   | ${'Refresh cluster resources'}
    ${'sap_instance_start'}         | ${'SAP instance start'}
    ${'sap_instance_stop'}          | ${'SAP instance stop'}
    ${'sap_system_start'}           | ${'SAP system start'}
    ${'sap_system_stop'}            | ${'SAP system stop'}
    ${'pacemaker_enable'}           | ${'Enable Pacemaker'}
    ${'pacemaker_disable'}          | ${'Disable Pacemaker'}
    ${'database_start'}             | ${'Database start'}
    ${'database_stop'}              | ${'Database stop'}
    ${'cluster_host_start'}         | ${'Set node online in cluster'}
    ${'cluster_host_stop'}          | ${'Set node offline in cluster'}
    ${'reboot'}                     | ${'Reboot host'}
  `(`should return the operation $operation label`, ({ operation, label }) => {
    expect(getOperationLabel(operation)).toBe(label);
  });

  it.each`
    operation                       | title
    ${'unknown'}                    | ${'unknown operation'}
    ${'database_start'}             | ${'Start database'}
    ${'database_stop'}              | ${'Stop database'}
    ${'sap_system_start'}           | ${'Start SAP system'}
    ${'sap_system_stop'}            | ${'Stop SAP system'}
    ${'sap_instance_start'}         | ${'Start SAP instance'}
    ${'sap_instance_stop'}          | ${'Stop SAP instance'}
    ${'saptune_solution_apply'}     | ${'Apply Saptune solution'}
    ${'saptune_solution_change'}    | ${'Change Saptune solution'}
    ${'saptune_solution'}           | ${'Apply/Change Saptune solution'}
    ${'pacemaker_enable'}           | ${'Enable Pacemaker'}
    ${'pacemaker_disable'}          | ${'Disable Pacemaker'}
    ${'cluster_maintenance_change'} | ${'Maintenance change'}
    ${'cluster_host_start'}         | ${'Set node online in cluster'}
    ${'cluster_host_stop'}          | ${'Set node offline in cluster'}
    ${'cluster_resource_refresh'}   | ${'Refresh resources'}
    ${'reboot'}                     | ${'Reboot host'}
  `(`should return the operation $operation title`, ({ operation, title }) => {
    expect(getOperationTitle(operation)).toBe(title);
  });

  it.each`
    operation                        | name
    ${'unknown'}                     | ${'unknown'}
    ${'saptuneapplysolution@v1'}     | ${'saptune_solution_apply'}
    ${'saptunechangesolution@v1'}    | ${'saptune_solution_change'}
    ${'clustermaintenancechange@v1'} | ${'cluster_maintenance_change'}
    ${'clusterresourcerefresh@v1'}   | ${'cluster_resource_refresh'}
    ${'sapinstancestart@v1'}         | ${'sap_instance_start'}
    ${'sapinstancestop@v1'}          | ${'sap_instance_stop'}
    ${'sapsystemstart@v1'}           | ${'sap_system_start'}
    ${'sapsystemstop@v1'}            | ${'sap_system_stop'}
    ${'pacemakerenable@v1'}          | ${'pacemaker_enable'}
    ${'pacemakerdisable@v1'}         | ${'pacemaker_disable'}
    ${'databasestart@v1'}            | ${'database_start'}
    ${'databasestop@v1'}             | ${'database_stop'}
    ${'crmclusterstart@v1'}          | ${'cluster_host_start'}
    ${'crmclusterstop@v1'}           | ${'cluster_host_stop'}
    ${'hostreboot@v1'}               | ${'reboot'}
  `(
    `should return the operation $operation internal name`,
    ({ operation, name }) => {
      expect(getOperationInternalName(operation)).toBe(name);
    }
  );

  it.each`
    operation                       | resourceType
    ${'unknown'}                    | ${'unknown'}
    ${'saptune_solution_apply'}     | ${'host'}
    ${'saptune_solution_change'}    | ${'host'}
    ${'saptune_solution'}           | ${'host'}
    ${'cluster_maintenance_change'} | ${'cluster'}
    ${'cluster_resource_refresh'}   | ${'cluster'}
    ${'sap_instance_start'}         | ${'application_instance'}
    ${'sap_instance_stop'}          | ${'application_instance'}
    ${'sap_system_start'}           | ${'sap_system'}
    ${'sap_system_stop'}            | ${'sap_system'}
    ${'pacemaker_enable'}           | ${'cluster_host'}
    ${'pacemaker_disable'}          | ${'cluster_host'}
    ${'database_start'}             | ${'database'}
    ${'database_stop'}              | ${'database'}
    ${'cluster_host_start'}         | ${'cluster_host'}
    ${'cluster_host_stop'}          | ${'cluster_host'}
    ${'reboot'}                     | ${'host'}
  `(
    `should return the operation $operation resource type`,
    ({ operation, resourceType }) => {
      expect(getOperationResourceType(operation)).toBe(resourceType);
    }
  );

  it('should check if an operation succeeded', () => {
    expect(operationSucceeded('UPDATED')).toBeTruthy();
    expect(operationSucceeded('NOT_UPDATED')).toBeTruthy();
    expect(operationSucceeded('FAILED')).toBeFalsy();
  });
});

describe('operations disclaimer', () => {
  beforeEach(() => {
    resetOperationDisclaimer();
  });

  afterEach(() => {
    window.localStorage.removeItem(STORAGE_OPERATION_DISCLAIMER_KEY);
  });

  test('should detect whether the operation disclaimer should be shown', () => {
    expect(shouldShowOperationDisclaimer()).toBe(true);
  });

  test('should waive the operation disclaimer', () => {
    expect(shouldShowOperationDisclaimer()).toBe(true);
    waiveOperationDisclaimer();
    expect(shouldShowOperationDisclaimer()).toBe(false);
  });
});

describe('buildBulkOperationRequestedMessage', () => {
  it.each`
    total | failed | expected
    ${3}  | ${0}   | ${'Operation Reboot host requested on 3 hosts'}
    ${3}  | ${1}   | ${'Operation Reboot host requested on 3 hosts (1 failed)'}
    ${1}  | ${1}   | ${'Operation Reboot host requested on 1 host (1 failed)'}
  `(
    'should build the message for total $total and failed $failed',
    ({ total, failed, expected }) => {
      expect(
        buildBulkOperationRequestedMessage({
          operation: 'reboot',
          total,
          failed,
          singular: 'host',
          plural: 'hosts',
        })
      ).toBe(expected);
    }
  );
});

describe('isOperationPermitted', () => {
  it.each`
    userAbilities                   | expected
    ${[]}                           | ${false}
    ${['baz:qux']}                  | ${false}
    ${['foo:bar']}                  | ${true}
    ${['baz:qux', 'bar:baz']}       | ${true}
    ${['operation:all']}            | ${true}
    ${['all:all']}                  | ${true}
    ${['baz:qux', 'operation:all']} | ${true}
  `(
    'should check the abilities $userAbilities',
    ({ userAbilities, expected }) => {
      const abilities = userAbilities.map((ability) => {
        const [name, resource] = ability.split(':');
        return abilityFactory.build({ name, resource });
      });

      expect(isOperationPermitted(abilities, ['foo:bar', 'bar:baz'])).toBe(
        expected
      );
    }
  );
});

describe('createOperationPermission', () => {
  const abilities = abilityFactory.buildList(1, {
    name: 'foo',
    resource: 'bar',
  });

  it('should use the custom check with the permitted abilities', () => {
    const check = jest.fn().mockReturnValue(true);

    expect(
      createOperationPermission(check)(abilities, ['foo:bar', 'bar:baz'])
    ).toBeTruthy();
    expect(check).toHaveBeenCalledWith(abilities, ['foo:bar', 'bar:baz']);
  });

  it('should return the custom check result', () => {
    expect(
      createOperationPermission(() => false)(abilities, ['foo:bar'])
    ).toBeFalsy();
  });

  it('should not forward all:all and operation:all to the custom check', () => {
    const check = jest.fn().mockReturnValue(false);

    createOperationPermission(check)(abilities, [
      'all:all',
      'foo:bar',
      'operation:all',
    ]);

    expect(check).toHaveBeenCalledWith(abilities, ['foo:bar']);
  });

  it.each(['all:all', 'operation:all'])(
    'should permit with %s without calling the custom check',
    (ability) => {
      const check = jest.fn().mockReturnValue(false);
      const [name, resource] = ability.split(':');

      expect(
        createOperationPermission(check)(
          abilityFactory.buildList(1, { name, resource }),
          ['foo:bar']
        )
      ).toBeTruthy();
      expect(check).not.toHaveBeenCalled();
    }
  );

  it('should require all the permitted abilities with isPermittedAll', () => {
    const isPermitted = createOperationPermission(isPermittedAll);
    const permitted = ['foo:bar', 'bar:baz'];

    expect(isPermitted(abilities, permitted)).toBeFalsy();
    expect(
      isPermitted(
        [...abilities, abilityFactory.build({ name: 'bar', resource: 'baz' })],
        permitted
      )
    ).toBeTruthy();
  });
});
