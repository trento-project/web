// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React, { useState } from 'react';
import { find, get, noop } from 'lodash';
import Select from '@common/Select';
import {
  SAPTUNE_SOLUTION_FAMILY,
  SAPTUNE_SOLUTION_TO_FAMILY,
  SAPTUNE_SOLUTIONS_BY_FAMILY,
  SAPTUNE_SOLUTION_FAMILY_LABEL,
} from '@lib/model/hosts';
import { SAPTUNE_SOLUTION, getOperationTitle } from '@lib/operations';
import OperationModal from './OperationModal';

const NOT_SELECTED = 'Select a Saptune solution family';

const families = Object.values(SAPTUNE_SOLUTION_FAMILY);

const options = [
  { value: NOT_SELECTED, label: NOT_SELECTED },
  ...families.map((value) => ({
    value,
    label: SAPTUNE_SOLUTION_FAMILY_LABEL[value],
  })),
];

const getHostLabel = ({ hostname, saptuneStatus }) => {
  const currentlyApplied = get(saptuneStatus, 'applied_solution.id');
  if (!currentlyApplied) {
    return hostname;
  }
  const family =
    SAPTUNE_SOLUTION_FAMILY_LABEL[SAPTUNE_SOLUTION_TO_FAMILY[currentlyApplied]];
  const familySuffix = family ? ` (${family})` : '';
  return `${hostname} - Current solution ${currentlyApplied}${familySuffix}`;
};

function SaptuneSolutionBulkOperationModal({
  hosts = [],
  isOpen = false,
  onRequest = noop,
  onCancel = noop,
}) {
  const [solutionFamily, setSolutionFamily] = useState(NOT_SELECTED);

  const title = getOperationTitle(SAPTUNE_SOLUTION);

  return (
    <OperationModal
      title={title}
      description="Select the Saptune tuning solution for the following hosts:"
      operationText={title}
      resources={hosts.map((host) => ({
        id: host.id,
        label: getHostLabel(host),
      }))}
      requestDisabled={solutionFamily === NOT_SELECTED}
      isOpen={isOpen}
      onRequest={() => {
        onRequest(solutionFamily);
        setSolutionFamily(NOT_SELECTED);
      }}
      onCancel={() => {
        onCancel();
        setSolutionFamily(NOT_SELECTED);
      }}
    >
      <div className="flex items-center justify-start gap-2 mt-4">
        <p className="font-semibold text-gray-900 tracking-wide">
          Saptune Solution Family
        </p>
        <Select
          className="ml-auto !w-2/3"
          aria-label="solutions"
          options={options}
          value={find(options, { value: solutionFamily })}
          onChange={setSolutionFamily}
        />
      </div>
      <div className="mt-2 text-sm italic text-gray-500">
        <p>
          The solution applied to each host depends on the SAP workloads running
          in it:
        </p>
        <ul className="list-disc list-inside">
          {families.map((family) => (
            <li key={family}>
              {SAPTUNE_SOLUTION_FAMILY_LABEL[family]}:{' '}
              {SAPTUNE_SOLUTIONS_BY_FAMILY[family].join(', ')}
            </li>
          ))}
        </ul>
      </div>
    </OperationModal>
  );
}

export default SaptuneSolutionBulkOperationModal;
