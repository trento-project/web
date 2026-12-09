// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { capitalize } from 'lodash';

import { computedIconCssClass } from '@lib/icon';

import {
  EOS_CHECK_CIRCLE_OUTLINED,
  EOS_CHECK_CIRCLE_FILLED,
  EOS_ERROR_OUTLINED,
  EOS_WARNING_OUTLINED,
  EOS_LENS_FILLED,
  EOS_ERROR_FILLED,
  EOS_WARNING_FILLED,
  EOS_REMOVE_FILLED,
} from 'eos-icons-react';

import classNames from 'classnames';
import Spinner from '@common/Spinner';
import StaleIconWrapper from '@common/StaleIconWrapper';

const PassingIconBlank = StaleIconWrapper(EOS_CHECK_CIRCLE_OUTLINED);
const PassingIconLink = StaleIconWrapper(EOS_CHECK_CIRCLE_FILLED);
const WarningIconBlank = StaleIconWrapper(EOS_WARNING_OUTLINED);
const WarningIconLink = StaleIconWrapper(EOS_WARNING_FILLED);
const CriticalIconBlank = StaleIconWrapper(EOS_ERROR_OUTLINED);
const CriticalIconLink = StaleIconWrapper(EOS_ERROR_FILLED);
const UnknownIcon = StaleIconWrapper(EOS_LENS_FILLED);

const HEALTH_DETAILS_LABELS = {
  // Common (Cluster and Host)
  checks_health: 'Overall Checks Results',

  // Cluster
  replication_health: 'System Replication Status',
  distributed_health: 'Instance Distribution Status',
  sbd_health: 'Overall SBD Device Health',

  // Host
  saptune_health: 'Saptune Tuning Status',
  software_updates_discovery_health: 'Relevant Patches',

  // SAP System
  instances_health: 'Overall Instance Status',
  database_health: 'Database Health',
};

const HEALTH_TO_STATUS = {
  passing: 'green',
  warning: 'yellow',
  critical: 'red',
  unknown: 'gray',
};

const STATUS_KEYS = ['instances_health', 'database_health'];

const formatHealthDetailValue = (key, value) => {
  if (STATUS_KEYS.includes(key)) {
    return capitalize(HEALTH_TO_STATUS[value] || value);
  }
  return capitalize(value);
};

const formatHealthDetails = (healthDetails) =>
  Object.entries(HEALTH_DETAILS_LABELS).reduce((acc, [key, label]) => {
    if (healthDetails?.[key]?.value) {
      acc[label] = formatHealthDetailValue(key, healthDetails[key].value);
    }
    return acc;
  }, {});

const renderHealthDetails = (healthDetails) => {
  const formattedDetails = formatHealthDetails(healthDetails);
  const entries = Object.entries(formattedDetails);

  if (entries.length === 0) {
    return null;
  }

  return (
    <div className="text-left">
      {entries.map(([label, value]) => (
        <div key={label}>
          {label}: {value}
        </div>
      ))}
    </div>
  );
};

function HealthIcon({
  health = undefined,
  centered = false,
  hoverOpacity = true,
  size = 'l',
  isLink = false,
  staleAt = null,
  timezone = 'Etc/UTC',
  ariaLabelPrefix = '',
  healthDetails = null,
}) {
  const hoverOpacityClass = {
    'hover:opacity-75': hoverOpacity,
    'hover:opacity-100': !hoverOpacity,
  };
  const ariaLabelPre = `${ariaLabelPrefix ? `${ariaLabelPrefix} ` : ''}Health:`;
  const tooltipContent = renderHealthDetails(healthDetails);
  const tooltipEnabled = Boolean(staleAt || tooltipContent);

  switch (health) {
    case 'passing': {
      const PassingIcon = isLink ? PassingIconLink : PassingIconBlank;
      return (
        <PassingIcon
          centered={centered}
          className={classNames(hoverOpacityClass, 'fill-jungle-green-500')}
          size={size}
          staleAt={staleAt}
          timezone={timezone}
          tooltipEnabled={tooltipEnabled}
          tooltipContent={tooltipContent}
          ariaLabel={`${ariaLabelPre} Passing`}
          containerProps={{ 'data-health-state': health }}
        />
      );
    }

    case 'warning': {
      const WarningIcon = isLink ? WarningIconLink : WarningIconBlank;
      return (
        <WarningIcon
          centered={centered}
          className={classNames(hoverOpacityClass, 'fill-yellow-500')}
          size={size}
          staleAt={staleAt}
          timezone={timezone}
          tooltipEnabled={tooltipEnabled}
          tooltipContent={tooltipContent}
          ariaLabel={`${ariaLabelPre} Warning`}
          containerProps={{ 'data-health-state': health }}
        />
      );
    }

    case 'critical': {
      const CriticalIcon = isLink ? CriticalIconLink : CriticalIconBlank;
      return (
        <CriticalIcon
          centered={centered}
          className={classNames(hoverOpacityClass, 'fill-red-500')}
          size={size}
          staleAt={staleAt}
          timezone={timezone}
          tooltipEnabled={tooltipEnabled}
          tooltipContent={tooltipContent}
          ariaLabel={`${ariaLabelPre} Critical`}
          containerProps={{ 'data-health-state': health }}
        />
      );
    }

    case 'pending': {
      return <Spinner />;
    }

    case 'not_available': {
      return (
        <EOS_REMOVE_FILLED
          size={size}
          className={classNames(
            hoverOpacityClass,
            computedIconCssClass('fill-gray-500', centered)
          )}
        />
      );
    }

    default: {
      return (
        <UnknownIcon
          centered={centered}
          className={classNames(hoverOpacityClass, 'fill-gray-500')}
          size={size}
          staleAt={staleAt}
          timezone={timezone}
          tooltipEnabled={tooltipEnabled}
          tooltipContent={tooltipContent}
          ariaLabel={`${ariaLabelPre} Unknown`}
          containerProps={{ 'data-health-state': 'unknown' }}
        />
      );
    }
  }
}

export default HealthIcon;
