// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { faker } from '@faker-js/faker';

import { screen, render } from '@testing-library/react';
import '@testing-library/jest-dom';

import SettingsLoader, {
  Status as SettingsLoaderStatus,
  calculateStatus,
} from '.';

describe('SettingsLoader component', () => {
  it('should render the loading box', () => {
    const text = faker.lorem.paragraph();

    render(
      <SettingsLoader>
        <p>{text}</p>
      </SettingsLoader>
    );

    expect(screen.getByText(text)).toBeVisible();
  });

  it('should render the notification box in loading state', () => {
    render(<SettingsLoader status={SettingsLoaderStatus.LOADING} />);

    expect(screen.getByText('Loading Settings...')).toBeVisible();
  });

  it('should render a flat loading box by default', () => {
    render(<SettingsLoader status={SettingsLoaderStatus.LOADING} />);

    expect(
      screen.getByText('Loading Settings...').closest('.rounded-2xl')
    ).toHaveClass('shadow-none');
  });

  it('should render a raised loading box when not flat', () => {
    render(
      <SettingsLoader status={SettingsLoaderStatus.LOADING} flat={false} />
    );

    expect(
      screen.getByText('Loading Settings...').closest('.rounded-2xl')
    ).not.toHaveClass('shadow-none');
  });

  it('should render the notification box with connection error', () => {
    render(<SettingsLoader status={SettingsLoaderStatus.ERROR} />);

    expect(screen.getByText('Connection Error')).toBeVisible();
    expect(
      screen.getByText(
        'Unable to load Settings. Please try reloading this section.'
      )
    ).toBeVisible();
    expect(screen.getByRole('button')).toHaveTextContent('Reload');
  });

  it.each`
    input             | expected
    ${[true, true]}   | ${SettingsLoaderStatus.LOADING}
    ${[true, false]}  | ${SettingsLoaderStatus.LOADING}
    ${[false, true]}  | ${SettingsLoaderStatus.ERROR}
    ${[false, false]} | ${SettingsLoaderStatus.READY}
  `('should calculate $expected', ({ input, expected }) => {
    expect(calculateStatus(...input)).toBe(expected);
  });
});
