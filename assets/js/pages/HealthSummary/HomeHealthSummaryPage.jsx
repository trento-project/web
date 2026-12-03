// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { useSelector } from 'react-redux';

import { getUserProfile } from '@state/selectors/user';

import SystemTopology from '@common/SystemTopology';

import HomeHealthSummary from './HomeHealthSummary';

const renderSystemTopology = (id) => <SystemTopology sapSystemID={id} />;

export function HomeHealthSummaryPage() {
  const { loading, sapSystemsHealth } = useSelector(
    (state) => state.sapSystemsHealthSummary
  );

  const { timezone } = useSelector(getUserProfile);

  return (
    <HomeHealthSummary
      sapSystemsHealth={sapSystemsHealth}
      loading={loading}
      userTimezone={timezone}
      renderSystemTopology={renderSystemTopology}
    />
  );
}
