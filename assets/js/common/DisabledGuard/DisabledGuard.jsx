// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { isPermitted as defaultIsPermitted } from '@lib/model/users';

import Tooltip from '@common/Tooltip';

const ALL_PERMITTED = ['all:all'];

const DEFAULT_TOOLTIP_MESSAGE = 'You are not authorized for this action';

// DisabledGuard adds the `disabled` prop to the guarded element.
// The children element must be of one element.
// If the coming children is wrapped with a tooltip, the authorization tooltip
// supersedes the original tooltip in case of unauthorized access.
// The `isPermitted` function receives the user abilities and the permitted
// abilities (all:all included), and can be customized to change how they are checked.

function DisabledGuard({
  userAbilities = [],
  permitted = [],
  isPermitted = defaultIsPermitted,
  withTooltip = true,
  tooltipWrap = false,
  tooltipMessage = DEFAULT_TOOLTIP_MESSAGE,
  tooltipPlace = 'bottom',
  children,
}) {
  const permittedFor = ALL_PERMITTED.concat(permitted);

  if (isPermitted(userAbilities, permittedFor)) {
    return children;
  }

  const guardedElement =
    children.type === Tooltip ? children.props.children : children;

  const disabledElement = React.cloneElement(guardedElement, {
    disabled: true,
  });

  return (
    <Tooltip
      isEnabled={withTooltip}
      content={tooltipMessage}
      place={tooltipPlace}
      wrap={tooltipWrap}
    >
      {disabledElement}
    </Tooltip>
  );
}

export default DisabledGuard;
