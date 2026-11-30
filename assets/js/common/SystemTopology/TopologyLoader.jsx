// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';

import LoadingBox from '@common/LoadingBox';

function TopologyLoader() {
  return (
    <LoadingBox
      className="shadow-none rounded-lg w-full min-h-96 flex items-center justify-center"
      text="Loading topology..."
    />
  );
}

export default TopologyLoader;
