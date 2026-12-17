// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import {
  adminUser,
  userFactory,
  abilityFactory,
} from '@lib/test-utils/factories/users';

import { isPermitted, isPermittedAll, isAdmin } from './users';

describe('users', () => {
  it('should check if a user is admin', () => {
    const admin = adminUser.build({ username: 'admin' });
    expect(isAdmin(admin)).toBe(true);

    const user = userFactory.build({ username: 'other' });
    expect(isAdmin(user)).toBe(false);
  });

  it.each`
    permittedFor              | expectedIsPermitted
    ${[]}                     | ${false}
    ${['foo:bar']}            | ${true}
    ${['baz:qux', 'bar:baz']} | ${true}
    ${['baz:qux']}            | ${false}
    ${['qux:ber']}            | ${false}
  `(
    'should check if a user has permissions',
    ({ permittedFor, expectedIsPermitted }) => {
      const abilities = [
        abilityFactory.build({ name: 'foo', resource: 'bar' }),
        abilityFactory.build({ name: 'bar', resource: 'baz' }),
      ];

      expect(isPermitted(abilities, permittedFor)).toBe(expectedIsPermitted);
      expect(isPermitted([], permittedFor)).toBe(false);
    }
  );

  it.each`
    permittedFor                         | expectedIsPermittedAll
    ${['foo:bar']}                       | ${true}
    ${['foo:bar', 'bar:baz']}            | ${true}
    ${['bar:baz', 'foo:bar']}            | ${true}
    ${['foo:bar', 'baz:qux']}            | ${false}
    ${['baz:qux', 'qux:ber']}            | ${false}
    ${['foo:bar', 'bar:baz', 'baz:qux']} | ${false}
  `(
    'should check if a user has all the permissions',
    ({ permittedFor, expectedIsPermittedAll }) => {
      const abilities = [
        abilityFactory.build({ name: 'foo', resource: 'bar' }),
        abilityFactory.build({ name: 'bar', resource: 'baz' }),
      ];

      expect(isPermittedAll(abilities, permittedFor)).toBe(
        expectedIsPermittedAll
      );
      expect(isPermittedAll([], permittedFor)).toBe(false);
    }
  );
});
