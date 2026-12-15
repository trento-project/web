// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React, { useState } from 'react';
import classNames from 'classnames';
import { isEqual, noop, upperFirst } from 'lodash';

import Button from '@common/Button';
import Modal from '@common/Modal';
import Select from '@common/Select';
import Label from '@common/Label';
import Switch from '@common/Switch';

import { getError, getGlobalError } from '@lib/api/validationErrors';
import { CHECKS_FREQUENCY_UNITS } from '@lib/model/checksFrequency';

const defaultErrors = [];

const unitOptions = [
  { value: 'minute', label: 'Minutes' },
  { value: 'hour', label: 'Hours' },
  { value: 'week', label: 'Weeks' },
];

const toValueOption = (value) => ({ value, label: `${value}` });

const toFrequencyErrorMessage = (errors) =>
  [
    upperFirst(getError('frequency', errors)),
    upperFirst(getError('frequency/value', errors)),
    upperFirst(getError('frequency/unit', errors)),
  ]
    .filter(Boolean)
    .join('; ');

const toGlobalErrorMessage = (errors) => upperFirst(getGlobalError(errors));

/**
 * Value and unit selects
 */
function FrequencySpan({ frequency, disabled = false, onChange = noop }) {
  const unit = frequency?.unit;

  return (
    <div className="flex items-center space-x-2">
      <div className="w-1/4">
        <Select
          aria-label="checks-frequency-value"
          options={(CHECKS_FREQUENCY_UNITS[unit] ?? []).map(toValueOption)}
          value={frequency && toValueOption(frequency.value)}
          isDisabled={disabled}
          onChange={(value) => onChange({ ...frequency, value })}
        />
      </div>
      <div className="flex w-1/4">
        <Select
          className="min-w-32 max-w-fit"
          aria-label="checks-frequency-unit"
          options={unitOptions}
          value={unitOptions.find((option) => option.value === unit)}
          isDisabled={disabled}
          onChange={(newUnit) => {
            if (newUnit !== unit) {
              onChange({
                value: CHECKS_FREQUENCY_UNITS[newUnit][0],
                unit: newUnit,
              });
            }
          }}
        />
      </div>
    </div>
  );
}

/**
 * Display an error message. If no error is provided, an empty space is displayed to keep the layout stable
 * @param {string} text The error message to display
 * @returns {JSX.Element}
 */
function Error({ text }) {
  return text ? (
    <p className="text-red-500 mt-1" role="alert">
      {text}
    </p>
  ) : (
    <p className="mt-1">&nbsp;</p>
  );
}

const defaultFrequency = { value: 5, unit: 'minute' };

/**
 * Modal to edit checks frequency settings. Switching the periodic checks off
 * keeps the frequency, which is saved as well.
 *
 * With systemSettings, it edits the settings of a target. A target that
 * follows the system settings starts from them and saves null until a field
 * changes, else the own settings of the target are saved. "Reset to System
 * Settings" puts the system settings back. Save stays disabled until the
 * settings of the target differ from the stored ones
 */
function ChecksFrequencySettingsModal({
  open = false,
  loading = false,
  initialEnabled = true,
  initialFrequency,
  systemSettings,
  initialUseSystemSetting = false,
  errors = defaultErrors,
  onSave = noop,
  onCancel = noop,
  onClearErrors = noop,
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [frequency, setFrequency] = useState(
    initialFrequency ?? defaultFrequency
  );
  const [useSystemSetting, setUseSystemSetting] = useState(
    initialUseSystemSetting
  );

  const followsSystem = Boolean(systemSettings) && useSystemSetting;
  const shownEnabled = followsSystem ? systemSettings.enabled : enabled;
  const shownFrequency = followsSystem ? systemSettings.frequency : frequency;
  const unchanged = followsSystem
    ? Boolean(initialUseSystemSetting)
    : !initialUseSystemSetting &&
      enabled === initialEnabled &&
      isEqual(frequency, initialFrequency);
  const nothingToSave = Boolean(systemSettings) && unchanged;

  const editSettings = ({
    enabled: newEnabled = shownEnabled,
    frequency: newFrequency = shownFrequency ?? defaultFrequency,
  }) => {
    setEnabled(newEnabled);
    setFrequency(newFrequency);
    setUseSystemSetting(false);
    onClearErrors();
  };

  const frequencyError = toFrequencyErrorMessage(errors);
  const genericError = toGlobalErrorMessage(errors);

  return (
    <Modal
      className="!w-3/4 !max-w-3xl"
      title="Check Executions Settings"
      open={open}
      onClose={onCancel}
    >
      <div className="text-gray-500">Configure when the checks are run.</div>
      <div className="grid grid-cols-6 my-5 gap-6">
        <Label className="col-span-2" htmlFor="checks-frequency-enabled-input">
          Run Checks Periodically
        </Label>
        <div className="col-span-4">
          <Switch
            id="checks-frequency-enabled-input"
            name="checks-frequency-enabled-input"
            selected={shownEnabled}
            disabled={loading}
            onChange={(newEnabled) => editSettings({ enabled: newEnabled })}
          />
        </div>
        <Label className="col-span-2">Frequency</Label>
        <div className="col-span-4">
          <FrequencySpan
            frequency={shownFrequency}
            disabled={!shownEnabled || loading}
            onChange={(newFrequency) =>
              editSettings({ frequency: newFrequency })
            }
          />
          <Error text={frequencyError} />
        </div>
      </div>
      <div
        className={classNames('flex flex-row space-x-2 whitespace-nowrap', {
          'w-80': !systemSettings,
        })}
      >
        <Button
          type={systemSettings ? 'default-fit' : undefined}
          disabled={loading || nothingToSave}
          onClick={() => onSave(followsSystem ? null : { enabled, frequency })}
        >
          Save Settings
        </Button>
        {systemSettings && (
          <Button
            type="primary-white-fit"
            disabled={loading || followsSystem}
            onClick={() => {
              setUseSystemSetting(true);
              onClearErrors();
            }}
          >
            Reset to System Settings
          </Button>
        )}
        <Button
          type={systemSettings ? 'primary-white-fit' : 'primary-white'}
          onClick={onCancel}
        >
          Close
        </Button>
      </div>
      {genericError && (
        <div className="flex flex-row w-80 space-x-2">
          <Error text={genericError} />
        </div>
      )}
    </Modal>
  );
}

export default ChecksFrequencySettingsModal;
