// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import userEvent from '@testing-library/user-event';
import { waiveOperationDisclaimer } from '@lib/operations';
import SaptuneSolutionBulkOperationModal from './SaptuneSolutionBulkOperationModal';

const NOT_SELECTED = 'Select a Saptune solution family';

const NETWEAVER_FAMILY = 'NetWeaver based solution';
const S4HANA_FAMILY = 'S4HANA';

const solutionFamilies = [
  { solution: 'HANA', family: NETWEAVER_FAMILY },
  { solution: 'NETWEAVER', family: NETWEAVER_FAMILY },
  { solution: 'NETWEAVER+HANA', family: NETWEAVER_FAMILY },
  { solution: 'S4HANA-DBSERVER', family: S4HANA_FAMILY },
  { solution: 'S4HANA-APPSERVER', family: S4HANA_FAMILY },
  { solution: 'S4HANA-APP+DB', family: S4HANA_FAMILY },
];

const hosts = [
  ...solutionFamilies.map(({ solution }, index) => ({
    id: `host-${index}`,
    hostname: `host-${solution}`,
    saptuneStatus: { applied_solution: { id: solution } },
  })),
  {
    id: 'unknown-solution',
    hostname: 'unknown-solution-host',
    saptuneStatus: { applied_solution: { id: 'CUSTOM' } },
  },
  {
    id: 'no-solution',
    hostname: 'no-solution-host',
    saptuneStatus: { applied_solution: null },
  },
  { id: 'no-status', hostname: 'no-status-host' },
];

describe('SaptuneSolutionBulkOperationModal', () => {
  beforeAll(() => waiveOperationDisclaimer());

  it('should show correct title and description', async () => {
    await act(() =>
      render(<SaptuneSolutionBulkOperationModal hosts={hosts} isOpen />)
    );

    expect(screen.getByText('Apply/Change Saptune solution')).toBeVisible();
    expect(
      screen.getByText(
        'Select the Saptune tuning solution for the following hosts:'
      )
    ).toBeVisible();
  });

  it('should list the hosts with their currently applied solution and family', async () => {
    await act(() =>
      render(<SaptuneSolutionBulkOperationModal hosts={hosts} isOpen />)
    );

    const hostsList = within(
      screen.getByRole('list', { name: 'resources' })
    ).getAllByRole('listitem');

    expect(hostsList.map(({ textContent }) => textContent)).toEqual([
      ...solutionFamilies.map(
        ({ solution, family }) =>
          `host-${solution} - Current solution ${solution} (${family})`
      ),
      'unknown-solution-host - Current solution CUSTOM',
      'no-solution-host',
      'no-status-host',
    ]);
  });

  it('should show the solutions included in each family', async () => {
    await act(() =>
      render(<SaptuneSolutionBulkOperationModal hosts={hosts} isOpen />)
    );

    expect(
      screen.getByText(
        'NetWeaver based solution: HANA, NETWEAVER, NETWEAVER+HANA'
      )
    ).toBeVisible();
    expect(
      screen.getByText(
        'S4HANA: S4HANA-DBSERVER, S4HANA-APPSERVER, S4HANA-APP+DB'
      )
    ).toBeVisible();
  });

  it('should offer the solution families as options', async () => {
    const user = userEvent.setup();

    await act(() =>
      render(<SaptuneSolutionBulkOperationModal hosts={hosts} isOpen />)
    );

    await user.click(screen.getByRole('combobox', { name: 'solutions' }));

    expect(
      screen.getAllByRole('option').map(({ textContent }) => textContent)
    ).toEqual([NOT_SELECTED, 'NetWeaver based solution', 'S4HANA']);
  });

  it('should forbid requesting until a solution family is selected', async () => {
    const user = userEvent.setup();

    await act(() =>
      render(<SaptuneSolutionBulkOperationModal hosts={hosts} isOpen />)
    );

    expect(screen.getByText('Request')).toBeDisabled();

    await user.click(screen.getByText(NOT_SELECTED));
    await user.click(screen.getByRole('option', { name: 'S4HANA' }));

    expect(screen.getByText('Request')).toBeEnabled();
  });

  it.each`
    familyLabel                   | family
    ${'NetWeaver based solution'} | ${'netweaver'}
    ${'S4HANA'}                   | ${'s4hana'}
  `(
    'should request the operation with the $family solution family',
    async ({ familyLabel, family }) => {
      const user = userEvent.setup();
      const onRequest = jest.fn();

      await act(() =>
        render(
          <SaptuneSolutionBulkOperationModal
            hosts={hosts}
            isOpen
            onRequest={onRequest}
          />
        )
      );

      await user.click(screen.getByText(NOT_SELECTED));
      await user.click(screen.getByRole('option', { name: familyLabel }));
      await user.click(screen.getByText('Request'));

      expect(onRequest).toHaveBeenCalledWith(family);
    }
  );

  it('should call onCancel callback', async () => {
    const user = userEvent.setup();
    const onCancel = jest.fn();

    await act(() =>
      render(
        <SaptuneSolutionBulkOperationModal
          hosts={hosts}
          isOpen
          onCancel={onCancel}
        />
      )
    );

    await user.click(screen.getByText('Cancel'));

    expect(onCancel).toHaveBeenCalled();
  });

  it.each(['Request', 'Cancel'])(
    'should reset the selected family after clicking %s',
    async (button) => {
      const user = userEvent.setup();

      await act(() =>
        render(<SaptuneSolutionBulkOperationModal hosts={hosts} isOpen />)
      );

      await user.click(screen.getByText(NOT_SELECTED));
      await user.click(screen.getByRole('option', { name: 'S4HANA' }));
      expect(screen.getByText('Request')).toBeEnabled();

      await user.click(screen.getByText(button));

      await waitFor(() => {
        expect(screen.getByText('Request')).toBeDisabled();
        expect(screen.getByText(NOT_SELECTED)).toBeInTheDocument();
      });
    }
  );
});
