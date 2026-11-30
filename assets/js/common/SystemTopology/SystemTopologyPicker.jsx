// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import classNames from 'classnames';

import HealthIcon from '@common/HealthIcon';
import { getSystemTopologies } from '@state/selectors/systemTopology';

import SystemTopology from './SystemTopology';

function SystemTopologyPicker({
  sapSystemIDs,
  initialNodeKey = null,
  emptyMessage,
}) {
  const { byID } = useSelector(getSystemTopologies);
  const [pickedID, setPickedID] = useState(null);

  if (sapSystemIDs.length === 0) return <p>{emptyMessage}</p>;

  const selectedID = sapSystemIDs.includes(pickedID)
    ? pickedID
    : sapSystemIDs[0];

  return (
    <div className="space-y-3">
      {sapSystemIDs.length > 1 && (
        <div
          role="group"
          aria-label="SAP systems"
          className="flex flex-wrap gap-2"
        >
          {sapSystemIDs
            .filter((id) => byID[id])
            .map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === selectedID}
                onClick={() => setPickedID(id)}
                className={classNames(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium',
                  id === selectedID
                    ? 'border-jungle-green-500 bg-jungle-green-100 text-gray-900'
                    : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                )}
              >
                <HealthIcon health={byID[id].health} />
                {byID[id].sid}
              </button>
            ))}
        </div>
      )}
      <SystemTopology
        key={`${selectedID}:${initialNodeKey}`}
        sapSystemID={selectedID}
        initialNodeKey={initialNodeKey}
      />
    </div>
  );
}

export default SystemTopologyPicker;
