// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { getFromConfig } from '@lib/config';

let TRENTO_ADMIN_USERNAME;

const getAdminUsername = () => {
  if (TRENTO_ADMIN_USERNAME === undefined) {
    TRENTO_ADMIN_USERNAME = getFromConfig('adminUsername') || 'admin';
  }
  return TRENTO_ADMIN_USERNAME;
};

export const isAdmin = (user) => user.username === getAdminUsername();

const toAbilityNames = (userAbilities) =>
  userAbilities.map(({ name, resource }) => `${name}:${resource}`);

export const isPermitted = (userAbilities, permittedFor) =>
  toAbilityNames(userAbilities).some((ability) =>
    permittedFor.includes(ability)
  );

export const isPermittedAll = (userAbilities, permittedFor) => {
  const abilities = toAbilityNames(userAbilities);
  return permittedFor.every((ability) => abilities.includes(ability));
};
