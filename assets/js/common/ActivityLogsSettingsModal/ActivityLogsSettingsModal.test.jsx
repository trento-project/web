// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { faker } from '@faker-js/faker';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { defaultGlobalError } from '@lib/api/validationErrors';
import ErrorBoundary from '@lib/test-utils/ui/ErrorBoundary';
import ActivityLogsSettingsModal from '.';

const positiveInt = () => faker.number.int({ min: 1 });

describe('ActivityLogsSettingsModal component', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => null);
  });

  afterEach(() => {
    /* eslint-disable-next-line */
    console.error.mockRestore();
  });

  it('renders correctly', async () => {
    const initialRetentionTime = { value: faker.number.int(), unit: 'day' };
    await act(async () =>
      render(
        <ActivityLogsSettingsModal
          open
          onSave={() => {}}
          onChange={() => {}}
          initialRetentionTime={initialRetentionTime}
        />
      )
    );

    await waitFor(() => {
      expect(screen.getByText('Retention Time')).toBeVisible();

      expect(screen.getByRole('spinbutton')).toHaveValue();
      expect(screen.getByRole('spinbutton')).toBeVisible();
      expect(screen.getByText(initialRetentionTime.unit)).toBeVisible();
    });
  });

  it('should leave no blank line below the buttons without a generic error', async () => {
    await act(async () =>
      render(
        <ActivityLogsSettingsModal
          open
          onSave={() => {}}
          onCancel={() => {}}
          initialRetentionTime={{ value: 1, unit: 'day' }}
        />
      )
    );

    expect(
      screen.getByRole('button', { name: 'Cancel' }).parentElement
        .nextElementSibling
    ).toBeNull();
  });

  it('should throw when required props are not provided', async () => {
    const errorSpy = jest.fn();

    await act(async () =>
      render(
        <ErrorBoundary onError={errorSpy}>
          <ActivityLogsSettingsModal
            open
            onSave={() => {}}
            onChange={() => {}}
          />
        </ErrorBoundary>
      )
    );

    expect(errorSpy).toHaveBeenCalled();
    /* eslint-disable-next-line */
    expect(console.error).toHaveBeenCalledWith(
      expect.any(String),
      TypeError("Cannot read properties of undefined (reading 'value')"),
      expect.any(String),
      expect.any(String)
    );
  });

  it('should try to save all the changed fields', async () => {
    const user = userEvent.setup();
    const initialRetentionTime = {
      value: positiveInt(),
      unit: 'month',
    };
    const expectedRetentionTime = {
      value: positiveInt(),
      unit: 'day',
    };
    const onSave = jest.fn();

    await act(() =>
      render(
        <ActivityLogsSettingsModal
          open
          initialRetentionTime={initialRetentionTime}
          onSave={onSave}
          onCancel={() => {}}
        />
      )
    );

    // first clean up the text input then type the new value
    const textInput = screen.getByRole('spinbutton');
    await user.type(
      textInput,
      '{backspace}'.repeat(`${initialRetentionTime.value}`.length)
    );
    await user.type(textInput, `${expectedRetentionTime.value}`);

    // the first click opens the select, the second select the element
    await user.click(screen.getByText(initialRetentionTime.unit));
    await user.click(screen.getByText(expectedRetentionTime.unit));

    await user.click(screen.getByText('Save Settings'));

    expect(onSave).toHaveBeenCalledWith({
      retention_time: expectedRetentionTime,
    });
  });

  it('should try to save all the unchanged fields', async () => {
    const user = userEvent.setup();
    const initialRetentionTime = { value: positiveInt(), unit: 'month' };
    const onSave = jest.fn();

    await act(() =>
      render(
        <ActivityLogsSettingsModal
          open
          initialRetentionTime={initialRetentionTime}
          onSave={onSave}
          onCancel={() => {}}
        />
      )
    );

    await user.click(screen.getByText('Save Settings'));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        retention_time: initialRetentionTime,
      });
    });
  });

  const valueError = {
    detail: faker.lorem.words(20),
    source: { pointer: '/retention_time/value' },
    title: faker.lorem.words(10),
  };
  const unitError = {
    detail: faker.lorem.words(20),
    source: { pointer: '/retention_time/unit' },
    title: faker.lorem.words(10),
  };

  it.each`
    scenario                               | errors                             | expectedErrorMessage
    ${'value error'}                       | ${[valueError]}                    | ${valueError.detail}
    ${'unit error'}                        | ${[unitError]}                     | ${unitError.detail}
    ${'value and unit errors (1)'}         | ${[valueError, unitError]}         | ${valueError.detail}
    ${'value and unit errors (2)'}         | ${[valueError, unitError]}         | ${unitError.detail}
    ${'generic error'}                     | ${['a generic error']}             | ${defaultGlobalError.detail}
    ${'generic error and value error (1)'} | ${['a generic error', valueError]} | ${defaultGlobalError.detail}
    ${'generic error and value error (2)'} | ${['a generic error', valueError]} | ${valueError.detail}
  `(
    'should display errors on $scenario',
    async ({ errors, expectedErrorMessage }) => {
      const initialRetentionTime = { value: positiveInt(), unit: 'month' };

      await act(() =>
        render(
          <ActivityLogsSettingsModal
            errors={errors}
            initialRetentionTime={initialRetentionTime}
            open
            onSave={() => {}}
            onCancel={() => {}}
          />
        )
      );

      await waitFor(() => {
        expect(
          screen.getAllByText(expectedErrorMessage, { exact: false })
        ).toHaveLength(1);
      });
    }
  );
});
