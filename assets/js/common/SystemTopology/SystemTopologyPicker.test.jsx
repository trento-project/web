// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { renderWithRouter, withState } from '@lib/test-utils';

import { demoTopologyLists } from './demoTopology';
import { SystemTopologyPicker } from '.';

const stateOf = (lists) => ({
  sapSystemsList: {
    sapSystems: lists.sapSystems,
    applicationInstances: lists.applicationInstances,
  },
  databasesList: { databaseInstances: lists.databaseInstances },
  hostsList: { hosts: lists.hosts },
  clustersList: { clusters: lists.clusters },
});

const renderPicker = (props, lists = demoTopologyLists()) => {
  const state = stateOf(lists);
  const ui = (p) => withState(<SystemTopologyPicker {...p} />, state)[0];
  const result = renderWithRouter(ui(props));
  return {
    ...result,
    rerenderPicker: (p) => result.rerender(ui(p)),
  };
};

const picker = () => screen.queryByRole('group', { name: 'SAP systems' });
const chips = () => (picker() ? within(picker()).getAllByRole('button') : []);
const chip = (sid) =>
  within(picker()).getByRole('button', { name: new RegExp(sid) });
const topologyOf = (sid) =>
  screen.getByRole('group', { name: new RegExp(`^${sid}, `) });

describe('SystemTopologyPicker', () => {
  it('draws the first system with the given node in focus', () => {
    renderPicker({
      sapSystemIDs: ['nwq-id', 'nwp-id'],
      initialNodeKey: 'tier:db',
    });

    expect(topologyOf('NWQ')).toBeInTheDocument();
    expect(
      screen.getByRole('complementary', { name: 'NWQ details' })
    ).toBeInTheDocument();
    expect(chip('NWQ')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('NWP')).toHaveAttribute('aria-pressed', 'false');
  });

  it('draws the picked system', async () => {
    const user = userEvent.setup();
    renderPicker({ sapSystemIDs: ['nwq-id', 'nwp-id'] });

    await user.click(chip('NWP'));

    expect(topologyOf('NWP')).toBeInTheDocument();
    expect(chip('NWP')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('NWQ')).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps the picked system when the order changes', async () => {
    const user = userEvent.setup();
    const { rerenderPicker } = renderPicker({
      sapSystemIDs: ['nwq-id', 'nwp-id'],
    });
    await user.click(chip('NWP'));

    rerenderPicker({ sapSystemIDs: ['nwp-id', 'nwq-id'] });

    expect(topologyOf('NWP')).toBeInTheDocument();
    expect(chip('NWP')).toHaveAttribute('aria-pressed', 'true');
  });

  it('selects the first system when the picked one leaves the list', async () => {
    const user = userEvent.setup();
    const { rerenderPicker } = renderPicker({
      sapSystemIDs: ['nwq-id', 'nwp-id', 's4q-id'],
    });
    await user.click(chip('NWP'));

    rerenderPicker({ sapSystemIDs: ['nwq-id', 's4q-id'] });

    expect(topologyOf('NWQ')).toBeInTheDocument();
    expect(chip('NWQ')).toHaveAttribute('aria-pressed', 'true');
  });

  it('puts the new node in focus when the initial node changes', () => {
    const { rerenderPicker } = renderPicker({
      sapSystemIDs: ['nwq-id'],
      initialNodeKey: 'tier:db',
    });
    expect(
      screen.getByRole('heading', { name: 'Database HDQ', level: 2 })
    ).toBeInTheDocument();

    rerenderPicker({ sapSystemIDs: ['nwq-id'], initialNodeKey: 'hosts' });

    expect(
      screen.getByRole('heading', { name: 'Hosts of NWQ', level: 2 })
    ).toBeInTheDocument();
  });

  it('shows the message without systems', () => {
    renderPicker({ sapSystemIDs: [], emptyMessage: 'No SAP system uses this' });

    expect(screen.getByText('No SAP system uses this')).toBeInTheDocument();
    expect(chips()).toHaveLength(0);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('shows no chips for one system', () => {
    renderPicker({ sapSystemIDs: ['nwp-id'] });

    expect(topologyOf('NWP')).toBeInTheDocument();
    expect(chips()).toHaveLength(0);
  });

  it('shows one chip per system for 20 systems', () => {
    const lists = demoTopologyLists();
    const [template] = lists.sapSystems;
    const copies = Array.from({ length: 20 }, (_, index) => ({
      ...template,
      id: `copy-${index}-id`,
      sid: `C${String(index).padStart(2, '0')}`,
    }));
    renderPicker(
      { sapSystemIDs: copies.map(({ id }) => id) },
      { ...lists, sapSystems: [...lists.sapSystems, ...copies] }
    );

    expect(chips()).toHaveLength(20);
    expect(chip('C00')).toHaveAttribute('aria-pressed', 'true');
  });
});
