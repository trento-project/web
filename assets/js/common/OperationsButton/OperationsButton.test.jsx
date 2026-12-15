// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import userEvent from '@testing-library/user-event';
import OperationsButton from './OperationsButton';

const mockOnClick = jest.fn();
const testOperations = [
  {
    value: 'Operation 1',
    running: false,
    disabled: false,
    permitted: ['foo:resource'],
    onClick: mockOnClick,
  },
  {
    value: 'Operation 2',
    running: false,
    disabled: false,
    permitted: ['bar:resource'],
    onClick: mockOnClick,
  },
];
const userAbilities = [{ name: 'all', resource: 'all' }];

describe('OperationsButton', () => {
  it('should show correct operations', async () => {
    const user = userEvent.setup();

    render(
      <OperationsButton
        operations={testOperations}
        userAbilities={userAbilities}
      />
    );

    expect(screen.getByText('Operations')).toBeInTheDocument();

    await user.click(screen.getByText('Operations'));

    expect(screen.getByText('Operation 1')).toBeInTheDocument();
    expect(screen.getByText('Operation 2')).toBeInTheDocument();

    await user.click(screen.getByText('Operation 1'));

    expect(mockOnClick).toHaveBeenCalled();
  });

  it('should show disabled operation', async () => {
    const user = userEvent.setup();
    const disabledOperations = Object.assign([], testOperations, {
      0: { ...testOperations[0], disabled: true },
    });

    render(
      <OperationsButton
        operations={disabledOperations}
        userAbilities={userAbilities}
      />
    );

    await user.click(screen.getByText('Operations'));

    expect(screen.getByText('Operation 1')).toBeDisabled();
    expect(screen.getByText('Operation 2')).toBeEnabled();
  });

  it('should show running operation with disabled entries', async () => {
    const user = userEvent.setup();
    const runningOperations = Object.assign([], testOperations, {
      0: { ...testOperations[0], running: true },
    });

    render(
      <OperationsButton
        operations={runningOperations}
        userAbilities={userAbilities}
      />
    );

    await user.click(screen.getByText('Operations'));

    expect(screen.getByText('Operation 1')).toBeDisabled();
    expect(screen.getByText('Operation 2')).toBeDisabled();

    const svgEl = screen
      .getByRole('menuitem', { name: 'Operation 1' })
      .querySelector("[data-testid='eos-svg-component']");
    expect(svgEl).toBeInTheDocument();
  });

  it('should forbid operation if the user does not have the correct abilities', async () => {
    const user = userEvent.setup();

    render(
      <OperationsButton
        operations={testOperations}
        userAbilities={[{ name: 'foo', resource: 'resource' }]}
      />
    );

    await user.click(screen.getByText('Operations'));

    expect(screen.getByText('Operation 1')).toBeEnabled();
    expect(screen.getByText('Operation 2')).toBeDisabled();

    await user.hover(screen.getByText('Operation 2'));
    expect(
      screen.queryByText('You are not authorized for this action')
    ).toBeInTheDocument();
  });

  it('should authorize operation if the user has operation:all ability', async () => {
    const user = userEvent.setup();

    render(
      <OperationsButton
        operations={testOperations}
        userAbilities={[{ name: 'operation', resource: 'all' }]}
      />
    );

    await user.click(screen.getByText('Operations'));

    expect(screen.getByText('Operation 1')).toBeEnabled();
    expect(screen.getByText('Operation 2')).toBeEnabled();
  });

  it('should use the custom isPermitted function of the operation', async () => {
    const user = userEvent.setup();
    const abilities = [
      { name: 'foo', resource: 'resource' },
      { name: 'bar', resource: 'resource' },
    ];
    const isPermitted = jest.fn().mockReturnValue(false);

    render(
      <OperationsButton
        operations={[{ ...testOperations[0], isPermitted }, testOperations[1]]}
        userAbilities={abilities}
      />
    );

    await user.click(screen.getByText('Operations'));

    expect(isPermitted).toHaveBeenCalledWith(abilities, [
      'all:all',
      'foo:resource',
    ]);
    expect(screen.getByText('Operation 1')).toBeDisabled();
    expect(screen.getByText('Operation 2')).toBeEnabled();
  });

  it('should show a transparent operations button', () => {
    const buttonText = 'test';
    render(
      <OperationsButton
        text={buttonText}
        transparent
        operations={testOperations}
        userAbilities={[]}
      />
    );

    expect(screen.getByText(buttonText)).toBeInTheDocument();
    const button = screen.getByRole('button', { value: buttonText });
    expect(button).toHaveClass('border-none');
    expect(button).toHaveClass('bg-transparent');
    expect(button).toHaveClass('text-sm');
  });

  it('should show a disabled operations button', () => {
    render(
      <OperationsButton
        disabled
        operations={testOperations}
        userAbilities={[]}
      />
    );

    expect(screen.getByText('Operations')).toBeDisabled();
  });

  it('should show a tooltip for disabled operations button', async () => {
    const user = userEvent.setup();
    const disabledTooltip = 'Operations disabled';

    render(
      <OperationsButton
        disabled
        disabledTooltip={disabledTooltip}
        operations={testOperations}
        userAbilities={[]}
      />
    );

    await user.hover(screen.getByText('Operations'));
    expect(screen.queryByText(disabledTooltip)).toBeInTheDocument();
  });
});
