// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { renderWithRouter, withState } from '@lib/test-utils';
import { hostFactory } from '@lib/test-utils/factories/hosts';
import {
  sapSystemFactory,
  sapSystemApplicationInstanceFactory,
} from '@lib/test-utils/factories/sapSystems';

import { buildTopologies } from './model';
import { demoMultiSidLists, demoTopologyLists } from './demoTopology';
import SystemTopology, { SystemTopologyView } from '.';

const topologies = buildTopologies(demoTopologyLists());

const view = (systemID, { initialNodeKey, lists } = {}) => (
  <SystemTopologyView
    topologies={lists ? buildTopologies(lists) : topologies}
    systemID={systemID}
    initialNodeKey={initialNodeKey}
  />
);

const renderView = (systemID, { route = '/', ...options } = {}) =>
  renderWithRouter(view(systemID, options), { route });

const panelOf = (sid) =>
  screen.getByRole('complementary', { name: `${sid} details` });
const tileOf = (sid) =>
  screen.getByRole('group', { name: new RegExp(`^${sid}, `) });
const panelHeading = (sid, name) =>
  within(panelOf(sid)).getByRole('heading', { name, level: 2 });
const panelButton = (sid, name) =>
  within(panelOf(sid)).getByRole('button', { name });
const linksOf = (element) =>
  within(element)
    .queryAllByRole('link')
    .map((link) => link.getAttribute('href'));

describe('SystemTopologyView', () => {
  it('lists every host of the SAP system from the hosts piece', async () => {
    const user = userEvent.setup();
    renderView('nwp-id');

    await user.click(panelButton('NWP', /^Hosts/));

    expect(panelHeading('NWP', 'Hosts of NWP')).toBeInTheDocument();
    expect(
      within(panelOf('NWP'))
        .getAllByRole('button', { name: /^vm/ })
        .map((row) => row.textContent.split(' ')[0].replace(/All.*$/, ''))
    ).toEqual([
      'vmnwp01',
      'vmnwp02',
      'vmnwpapp01',
      'vmnwpapp02',
      'vmhdp01',
      'vmhdp02',
    ]);
    expect(
      screen.getByRole('navigation', { name: 'Zoom path' })
    ).toHaveTextContent('NWP/Hosts');
  });

  describe('a database shared by three SAP systems', () => {
    const withS4X = () => {
      const lists = demoTopologyLists();
      return {
        ...lists,
        sapSystems: [
          ...lists.sapSystems,
          sapSystemFactory.build({
            id: 's4x-id',
            sid: 'S4X',
            database_id: 'hdq-id',
            database_sid: 'HDQ',
            health: 'warning',
            tags: [{ value: 'Quality' }],
          }),
        ],
        applicationInstances: [
          ...lists.applicationInstances,
          sapSystemApplicationInstanceFactory.build({
            sap_system_id: 's4x-id',
            sid: 'S4X',
            instance_number: '00',
            features: 'ABAP|GATEWAY|ICMAN|IGS',
            host_id: 'vms4xapp01-id',
            status: 'green',
          }),
        ],
        hosts: [
          ...lists.hosts,
          hostFactory.build({
            id: 'vms4xapp01-id',
            hostname: 'vms4xapp01',
            health: 'passing',
            heartbeat: 'passing',
            cluster_id: null,
          }),
        ],
      };
    };

    it('links a SAP system to every other one sharing its database', async () => {
      const user = userEvent.setup();
      renderView('nwq-id', { lists: withS4X() });

      expect(
        within(tileOf('NWQ'))
          .getAllByRole('link', { name: /^Go to / })
          .map((link) => link.getAttribute('aria-label'))
      ).toEqual(['Go to S4Q', 'Go to S4X']);

      await user.click(
        within(tileOf('NWQ')).getByRole('link', { name: 'Go to S4Q' })
      );

      expect(window.location.pathname).toBe('/sap_systems/s4q-id');
    });

    it('opens another SAP system from its chip with the keyboard', async () => {
      const user = userEvent.setup();
      renderView('nwq-id', { lists: withS4X() });
      const chip = within(tileOf('NWQ')).getByRole('link', {
        name: 'Go to S4X',
      });

      act(() => chip.focus());

      expect(chip).toHaveFocus();

      await user.keyboard('{Enter}');

      expect(window.location.pathname).toBe('/sap_systems/s4x-id');
    });

    it('lists the other SAP systems in the panel of the shared database', () => {
      renderView('s4q-id', { lists: withS4X(), initialNodeKey: 'tier:db' });

      expect(
        within(panelOf('S4Q'))
          .getAllByRole('link', { name: /^(NWQ|S4X)/ })
          .map((link) => link.getAttribute('href'))
      ).toEqual(['/sap_systems/nwq-id', '/sap_systems/s4x-id']);
    });

    it('names all of them on the database piece', () => {
      renderView('s4q-id', { lists: withS4X() });

      expect(panelButton('S4Q', /^Database HDQ/)).toHaveTextContent(
        'Shared with NWQ and S4X'
      );
    });
  });

  describe('a database shared by six SAP systems', () => {
    const withSixOnHDQ = () => {
      const lists = demoTopologyLists();
      const s4q = lists.sapSystems.find(({ sid }) => sid === 'S4Q');
      return {
        ...lists,
        sapSystems: [
          ...lists.sapSystems,
          ...['S4A', 'S4B', 'S4C', 'S4E'].map((sid) => ({
            ...s4q,
            id: `${sid.toLowerCase()}-id`,
            sid,
            health: 'passing',
          })),
        ],
      };
    };

    it('shows three other SAP systems and one box that opens the database for the rest', async () => {
      const user = userEvent.setup();
      renderView('nwq-id', { lists: withSixOnHDQ() });
      const boxes = within(tileOf('NWQ')).getAllByRole('link');

      expect(boxes.map((box) => box.getAttribute('aria-label'))).toEqual([
        'Go to S4Q',
        'Go to S4A',
        'Go to S4B',
        'Go to HDQ for 2 more SAP systems',
      ]);
      expect(boxes[3]).toHaveTextContent('+2 more');

      await user.click(boxes[3]);

      expect(window.location.pathname).toBe('/databases/hdq-id');
    });
  });

  describe('spotlight on the pieces of a SAP system', () => {
    const lit = (name) =>
      within(tileOf('NWP'))
        .getByRole('button', { name })
        .classList.contains('tn-lit');

    it('previews the focus of a piece while hovering it, without selecting it', async () => {
      const user = userEvent.setup();
      renderView('nwp-id');

      await user.hover(panelButton('NWP', /^Hosts/));

      expect(lit('Host vmnwp01')).toBe(true);
      expect(lit('Instance ASCS 00 on vmnwp01')).toBe(false);
      expect(panelHeading('NWP', 'NWP')).toBeInTheDocument();

      const instances = panelButton('NWP', /^Application instances/);
      await user.hover(instances);

      expect(lit('Instance ASCS 00 on vmnwp01')).toBe(true);
      expect(lit('Host vmnwp01')).toBe(false);

      await user.unhover(instances);

      expect(lit('Instance ASCS 00 on vmnwp01')).toBe(false);
      expect(lit('Host vmnwp01')).toBe(false);
    });

    it('goes back to the focus of the selected piece when the hover ends', async () => {
      const user = userEvent.setup();
      renderView('nwp-id', { initialNodeKey: 'hosts' });

      const host = panelButton('NWP', /^vmnwp02/);
      await user.hover(host);

      expect(lit('Host vmnwp02')).toBe(true);
      expect(lit('Host vmnwp01')).toBe(false);

      await user.unhover(host);

      expect(lit('Host vmnwp01')).toBe(true);
      expect(lit('Host vmnwp02')).toBe(true);
    });

    it('keeps the hosts in focus when the hosts piece is selected', async () => {
      const user = userEvent.setup();
      renderView('nwp-id');

      await user.click(panelButton('NWP', /^Hosts/));

      expect(lit('Host vmnwp01')).toBe(true);
      expect(lit('Host vmhdp02')).toBe(true);
      expect(lit('Instance ASCS 00 on vmnwp01')).toBe(false);
    });

    it('keeps the application tier and its instances in focus', async () => {
      const user = userEvent.setup();
      renderView('nwp-id');

      await user.click(panelButton('NWP', /^Application instances/));

      expect(lit('Application')).toBe(true);
      expect(lit('Instance ERS 10 on vmnwp02')).toBe(true);
      expect(lit('Instance HDB00 on vmhdp01')).toBe(false);
      expect(lit('Host vmnwp02')).toBe(false);
    });

    it('keeps a cluster with its hosts in focus, at the zoom of the SAP system', async () => {
      const user = userEvent.setup();
      const { container } = renderView('nwp-id');

      await user.click(panelButton('NWP', /^Application cluster/));

      expect(panelHeading('NWP', 'nwp_cluster')).toBeInTheDocument();
      expect(lit('Cluster nwp_cluster')).toBe(true);
      expect(lit('Host vmnwp02')).toBe(true);
      expect(lit('Instance ERS 10 on vmnwp02')).toBe(true);
      expect(lit('Host vmnwpapp01')).toBe(false);
      expect(container.querySelector('.tn-l2.tn-on')).not.toBeInTheDocument();
    });

    it('keeps a selected instance in focus with its tier and host', async () => {
      const user = userEvent.setup();
      renderView('nwp-id');

      await user.click(
        within(tileOf('NWP')).getByRole('button', {
          name: 'Instance ERS 10 on vmnwp02',
        })
      );

      expect(lit('Instance ERS 10 on vmnwp02')).toBe(true);
      expect(lit('Application')).toBe(true);
      expect(lit('Host vmnwp02')).toBe(true);
      expect(lit('Instance ASCS 00 on vmnwp01')).toBe(false);
    });
  });

  describe('a click on a host or a cluster', () => {
    const viewBoxOf = (sid) =>
      tileOf(sid).closest('svg').getAttribute('viewBox');
    const lit = (sid, name) =>
      within(tileOf(sid))
        .getByRole('button', { name })
        .classList.contains('tn-lit');

    beforeEach(() => {
      window.matchMedia = (query) => ({ matches: query.includes('reduce') });
    });

    afterEach(() => {
      delete window.matchMedia;
    });

    it('spotlights a host in place with what it runs, and goes back with Escape', async () => {
      const user = userEvent.setup();
      const { container } = renderView('bwp-id');
      const wholeDrawing = viewBoxOf('BWP');

      await user.click(
        within(tileOf('BWP')).getByRole('button', { name: 'Host vmhbwp01' })
      );

      expect(panelHeading('BWP', 'vmhbwp01')).toBeInTheDocument();
      expect(
        within(panelOf('BWP')).getByText('saptune not compliant')
      ).toBeInTheDocument();
      expect(
        within(panelOf('BWP')).getByRole('link', { name: 'Open host details' })
      ).toBeInTheDocument();
      expect(viewBoxOf('BWP')).toBe(wholeDrawing);
      expect(container.querySelector('.tn-l2')).not.toBeInTheDocument();
      expect(lit('BWP', 'Host vmhbwp01')).toBe(true);
      expect(lit('BWP', 'Instance HDB00 on vmhbwp01')).toBe(true);
      expect(lit('BWP', 'Host vmhbwp02')).toBe(false);

      await user.keyboard('{Escape}');

      expect(panelHeading('BWP', 'BWP')).toBeInTheDocument();
      expect(container.querySelector('.tn-body')).not.toHaveClass('tn-spotlit');
    });

    it('spotlights a cluster in place with its hosts and their instances', async () => {
      const user = userEvent.setup();
      const { container } = renderView('nwp-id');
      const wholeDrawing = viewBoxOf('NWP');

      await user.click(
        within(tileOf('NWP')).getByRole('button', {
          name: 'Cluster nwp_cluster',
        })
      );

      expect(panelHeading('NWP', 'nwp_cluster')).toBeInTheDocument();
      expect(
        within(panelOf('NWP')).getByRole('link', {
          name: 'Open cluster details',
        })
      ).toBeInTheDocument();
      expect(viewBoxOf('NWP')).toBe(wholeDrawing);
      expect(container.querySelector('.tn-l2')).not.toBeInTheDocument();
      expect(lit('NWP', 'Host vmnwp02')).toBe(true);
      expect(lit('NWP', 'Instance ERS 10 on vmnwp02')).toBe(true);
      expect(lit('NWP', 'Host vmnwpapp01')).toBe(false);
    });
  });

  it('highlights a hovered piece with its links and tells what it is', async () => {
    const user = userEvent.setup();
    const { container } = renderView('nwp-id');
    const ers = within(tileOf('NWP')).getByRole('button', {
      name: 'Instance ERS 10 on vmnwp02',
    });

    await user.hover(ers);

    expect(container.querySelector('.tn-body')).toHaveClass('tn-hovering');
    expect(ers).toHaveClass('tn-hl');
    expect(
      within(tileOf('NWP')).getByRole('button', { name: 'Host vmnwp02' })
    ).toHaveClass('tn-hl');
    expect(
      within(tileOf('NWP')).getByRole('button', { name: 'Host vmnwp01' })
    ).not.toHaveClass('tn-hl');
    expect(
      container.querySelector('[data-edge="tier:app>app:nwp-id:vmnwp02-id:10"]')
    ).toHaveClass('tn-hl');
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'ERS instance, status RED on vmnwp02'
    );

    await user.unhover(ers);

    expect(container.querySelector('.tn-body')).not.toHaveClass('tn-hovering');
    expect(container.querySelector('.tn-hl')).not.toBeInTheDocument();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('goes back to the SAP system with Escape after a click in the panel', async () => {
    const user = userEvent.setup();
    renderView('nwp-id');

    await user.click(panelButton('NWP', /^Hosts/));

    expect(panelHeading('NWP', 'Hosts of NWP')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(panelHeading('NWP', 'NWP')).toBeInTheDocument();
  });

  it('starts with the given node in focus', () => {
    renderView('nwp-id', { initialNodeKey: 'tier:db' });

    expect(
      within(tileOf('NWP'))
        .getByRole('button', { name: 'Database HDP' })
        .classList.contains('tn-lit')
    ).toBe(true);
    expect(panelHeading('NWP', 'Database HDP')).toBeInTheDocument();
  });

  it('focuses a problem from the To fix list', async () => {
    const user = userEvent.setup();
    renderView('nwp-id');

    const [first] = within(panelOf('NWP')).getAllByRole('button', {
      name: /, (critical|warning), hits /,
    });
    await user.click(first);

    expect(panelHeading('NWP', 'NWP ERS 10')).toBeInTheDocument();
    expect(
      within(panelOf('NWP')).getByRole('heading', { name: 'How to fix' })
    ).toBeInTheDocument();
    expect(
      within(panelOf('NWP')).getByRole('heading', { name: 'SAP systems hit' })
    ).toBeInTheDocument();
    expect(
      within(panelOf('NWP')).getByText(
        'sapcontrol -nr 10 -function GetProcessList'
      )
    ).toBeInTheDocument();
  });

  it('links the related entities to their detail pages', async () => {
    const user = userEvent.setup();
    const { unmount } = renderView('nwp-id');
    const up = () =>
      user.click(
        within(screen.getByRole('navigation', { name: 'Zoom path' })).getByRole(
          'button',
          { name: 'NWP' }
        )
      );

    expect(linksOf(panelOf('NWP'))).toContain('/sap_systems/nwp-id');

    await user.click(panelButton('NWP', /^Database HDP/));

    expect(linksOf(panelOf('NWP'))).toContain('/databases/hdp-id');

    await up();
    await user.click(panelButton('NWP', /^Application cluster/));

    expect(linksOf(panelOf('NWP'))).toContain('/clusters/nwp_cluster-id');

    await user.click(panelButton('NWP', /^vmnwp01/));

    expect(linksOf(panelOf('NWP'))).toContain('/hosts/vmnwp01-id');

    unmount();
    renderView('nwq-id', { initialNodeKey: 'tier:db' });

    expect(linksOf(panelOf('NWQ'))).toContain('/sap_systems/s4q-id');
  });

  it('hides the link to the page already open', async () => {
    const user = userEvent.setup();
    const { container } = renderView('nwp-id', {
      route: '/databases/hdp-id',
      initialNodeKey: 'tier:db',
    });

    expect(panelHeading('NWP', 'Database HDP')).toBeInTheDocument();
    expect(linksOf(container)).not.toContain('/databases/hdp-id');

    await user.click(panelButton('NWP', /^HDB00 on vmhdp01/));

    expect(panelHeading('NWP', 'HDB00')).toBeInTheDocument();
    expect(linksOf(container)).not.toContain('/databases/hdp-id');
  });

  it('keeps the focus when the lists update', async () => {
    const user = userEvent.setup();
    const { rerender } = renderView('nwp-id');

    await user.click(
      within(tileOf('NWP')).getByRole('button', { name: 'Host vmnwpapp01' })
    );
    rerender(view('nwp-id', { lists: demoTopologyLists() }));

    expect(panelHeading('NWP', 'vmnwpapp01')).toBeInTheDocument();
  });

  it('falls back to the system focus when the focused node is gone', async () => {
    const user = userEvent.setup();
    const lists = demoTopologyLists();
    const { rerender } = renderView('nwp-id');

    await user.click(
      within(tileOf('NWP')).getByRole('button', { name: 'Host vmnwpapp01' })
    );
    rerender(
      view('nwp-id', {
        lists: {
          ...lists,
          hosts: lists.hosts.filter(({ id }) => id !== 'vmnwpapp01-id'),
        },
      })
    );

    expect(panelHeading('NWP', 'NWP')).toBeInTheDocument();

    rerender(view('nwp-id', { lists }));

    expect(panelHeading('NWP', 'NWP')).toBeInTheDocument();
  });

  it('falls back to the system focus when the focused problem is gone', async () => {
    const user = userEvent.setup();
    const lists = demoTopologyLists();
    const { rerender } = renderView('nwp-id');

    await user.click(panelButton('NWP', /^NWP ERS 10, critical/));

    expect(panelHeading('NWP', 'NWP ERS 10')).toBeInTheDocument();

    rerender(
      view('nwp-id', {
        lists: {
          ...lists,
          applicationInstances: lists.applicationInstances.map((instance) =>
            instance.sid === 'NWP' && instance.instance_number === '10'
              ? { ...instance, status: 'green' }
              : instance
          ),
        },
      })
    );

    expect(panelHeading('NWP', 'NWP')).toBeInTheDocument();
  });

  it('keeps two topologies apart', async () => {
    const user = userEvent.setup();
    renderWithRouter(
      <>
        {view('nwp-id')}
        {view('nwq-id')}
      </>
    );
    const nwpHost = within(tileOf('NWP')).getByRole('button', {
      name: 'Host vmnwp01',
    });

    await user.click(nwpHost);
    await user.click(
      within(tileOf('NWQ')).getByRole('button', { name: 'Host vmnwqcs01' })
    );

    expect(panelHeading('NWP', 'vmnwp01')).toBeInTheDocument();
    expect(panelHeading('NWQ', 'vmnwqcs01')).toBeInTheDocument();

    await user.click(nwpHost);
    await user.keyboard('{Escape}');

    expect(panelHeading('NWP', 'NWP')).toBeInTheDocument();
    expect(panelHeading('NWQ', 'vmnwqcs01')).toBeInTheDocument();
  });

  it('gives each topology its own glyph ids', () => {
    renderWithRouter(
      <>
        {view('nwp-id')}
        {view('nwq-id')}
      </>
    );
    const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id);

    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);

    ['NWP', 'NWQ'].forEach((sid) => {
      const svg = tileOf(sid).closest('svg');
      const uses = screen
        .getByRole('group', { name: `${sid} topology` })
        .querySelectorAll('use');

      expect(uses.length).toBeGreaterThan(0);
      uses.forEach((use) => {
        const target = document.getElementById(
          use.getAttribute('href').slice(1)
        );

        expect(target).not.toBeNull();
        expect(svg).toContainElement(target);
      });
    });
  });

  it('shows no zoom path without a focus', async () => {
    const user = userEvent.setup();
    renderView('nwp-id');

    expect(
      screen.queryByRole('navigation', { name: 'Zoom path' })
    ).not.toBeInTheDocument();

    await user.click(panelButton('NWP', /^Hosts/));

    expect(
      screen.getByRole('navigation', { name: 'Zoom path' })
    ).toHaveTextContent('NWP/Hosts');
  });

  it.each([
    ['NWP', 'nwp-id'],
    ['NWQ', 'nwq-id'],
  ])('fits the tile of %s to its content', (sid, id) => {
    renderView(id);

    const bottom = Math.max(
      ...Object.values(topologies.byID[id].nodes).map(({ y, h }) => y + h)
    );
    const height = Number(
      tileOf(sid).querySelector('.tn-tile-bg').getAttribute('height')
    );

    expect(height - bottom).toBeGreaterThanOrEqual(8);
    expect(height - bottom).toBeLessThanOrEqual(16);
  });

  it('keeps the details button in view while the panel scrolls', () => {
    renderView('nwp-id');

    const section = within(panelOf('NWP'))
      .getByRole('link', { name: 'Open SAP system details' })
      .closest('div.px-5');

    expect(section).toHaveClass('sticky', 'bottom-0', 'bg-white');
  });

  it('scrolls the panel instead of growing the row', () => {
    renderView('nwp-id');

    const scroller = panelOf('NWP').firstElementChild;

    expect(panelOf('NWP')).toHaveClass('relative');
    expect(scroller).toHaveClass('absolute', 'inset-0', 'overflow-y-auto');
    expect(scroller).toContainElement(panelHeading('NWP', 'NWP'));
  });

  it('draws the tile on a dotted canvas that fills its column', () => {
    renderView('nwp-id');

    const svg = tileOf('NWP').closest('svg');
    const column = svg.parentElement.parentElement;

    expect(column).toHaveClass('tn-canvas');
    expect(svg).not.toHaveClass('tn-canvas');
  });

  it('explains the glyphs and the failure path under the drawing', () => {
    renderView('nwp-id');

    const legend = screen.getByRole('list', { name: 'Legend' });

    expect(
      within(legend)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent)
    ).toEqual(['Passing', 'Warning', 'Critical', 'Path from a failing piece']);
    expect(
      tileOf('NWP').closest('svg').parentElement.parentElement
    ).toContainElement(legend);
  });

  it('shows the health of the database itself on the database bar, and a failing instance by its path', () => {
    const lists = demoTopologyLists();
    renderView('nwq-id', {
      lists: {
        ...lists,
        databases: lists.databases.map((database) =>
          database.sid === 'HDQ' ? { ...database, health: 'passing' } : database
        ),
        databaseInstances: lists.databaseInstances.map((instance) =>
          instance.host_id === 'vmhdq02-id'
            ? { ...instance, status: 'red' }
            : instance
        ),
      },
    });
    const tile = within(tileOf('NWQ'));

    expect(tile.getByRole('button', { name: 'Database HDQ' })).toHaveClass(
      'tn-h-passing'
    );
    expect(
      tile.getByRole('button', { name: 'Instance HDB00 on vmhdq02' })
    ).toHaveClass('tn-h-critical');
    expect(
      tileOf('NWQ').querySelector(
        '[data-edge="tier:db>db:hdq-id:vmhdq02-id:00"]'
      )
    ).toHaveClass('tn-cause', 'tn-c-critical');
    expect(
      panelButton('NWQ', /^Database HDQ/)
        .querySelector('use')
        .getAttribute('href')
    ).toMatch(/-passing$/);
  });

  it('shows the health of the SAP system itself in its header, and a failing host by its path', () => {
    const lists = demoTopologyLists();
    renderView('nwd-id', {
      lists: {
        ...lists,
        hosts: lists.hosts.map((host) =>
          host.id === 'vmnwd01-id' ? { ...host, health: 'critical' } : host
        ),
      },
    });
    const header = panelHeading('NWD', 'NWD').closest('.flex');

    expect(tileOf('NWD')).toHaveAccessibleName(/^NWD, Passing\. /);
    expect(
      tileOf('NWD').querySelector('use[x="16"][y="16"]').getAttribute('href')
    ).toMatch(/-passing$/);
    expect(within(header).getByText('Passing')).toBeInTheDocument();
    expect(
      within(tileOf('NWD')).getByRole('button', { name: 'Host vmnwd01' })
    ).toHaveClass('tn-h-critical');
    expect(
      tileOf('NWD').querySelector(
        '[data-edge="app:nwd-id:vmnwd01-id:00>host:vmnwd01-id"]'
      )
    ).toHaveClass('tn-cause', 'tn-c-critical');
    expect(
      tileOf('NWD').querySelector('[data-edge="sys>tier:app"]')
    ).toHaveClass('tn-cause', 'tn-c-critical');
  });

  it('explains the dashed boxes in the legend when the drawing has them', () => {
    renderView('nwq-id');

    expect(
      within(screen.getByRole('list', { name: 'Legend' }))
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent)
    ).toEqual([
      'Passing',
      'Warning',
      'Critical',
      'Dashed box: outside this view, opens its page',
      'Path from a failing piece',
    ]);
  });

  it('keeps the zoom path out of the drawing column in every focus state', async () => {
    const user = userEvent.setup();
    renderView('nwp-id');
    const canvas = tileOf('NWP').closest('.tn-canvas');
    const zoomPath = () =>
      screen.queryByRole('navigation', { name: 'Zoom path' });

    expect(canvas).not.toContainElement(zoomPath());
    expect(canvas.firstElementChild.tagName).not.toBe('NAV');

    await user.click(
      within(tileOf('NWP')).getByRole('button', { name: 'Host vmnwp01' })
    );

    expect(zoomPath()).toBeInTheDocument();
    expect(canvas).not.toContainElement(zoomPath());
    expect(panelOf('NWP')).toContainElement(zoomPath());
    expect(canvas.querySelector('nav')).toBeNull();
    expect(canvas.firstElementChild).not.toHaveClass('h-8');
  });

  it('shows the zoom path at the top of the panel and goes back to the root from it', async () => {
    const user = userEvent.setup();
    renderView('nwp-id');

    await user.click(
      within(tileOf('NWP')).getByRole('button', { name: 'Host vmnwp01' })
    );
    const zoomPath = within(panelOf('NWP')).getByRole('navigation', {
      name: 'Zoom path',
    });

    expect(zoomPath).toHaveTextContent(/^NWP\/vmnwp01/);

    await user.click(within(zoomPath).getByRole('button', { name: 'NWP' }));

    expect(panelHeading('NWP', 'NWP')).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Zoom path' })
    ).not.toBeInTheDocument();
  });

  it('leaves room under the last row of the panel for the sticky details button', () => {
    renderView('nwp-id');

    expect(panelOf('NWP').firstElementChild).toHaveClass('scroll-pb-16');
  });

  it('leaves the rounded corners to its container', () => {
    renderView('nwp-id');
    const root = screen.getByRole('group', { name: 'NWP topology' });
    const canvas = tileOf('NWP').closest('svg').parentElement.parentElement;
    const sticky = within(panelOf('NWP'))
      .getByRole('link', { name: 'Open SAP system details' })
      .closest('div.px-5');

    [root, canvas, panelOf('NWP'), panelOf('NWP').firstElementChild, sticky]
      .map((element) => element.getAttribute('class'))
      .forEach((className) => {
        expect(className).not.toMatch(/rounded|radius/);
      });
  });

  it('shows the tooltip outside the topology, next to the pointer and inside the window', () => {
    renderView('nwp-id');
    const root = screen.getByRole('group', { name: 'NWP topology' });
    const ers = within(tileOf('NWP')).getByRole('button', {
      name: 'Instance ERS 10 on vmnwp02',
    });

    fireEvent.mouseMove(ers, { clientX: 100, clientY: 100 });

    const tooltip = screen.getByRole('tooltip');

    expect(tooltip.parentElement).toBe(document.body);
    expect(root).not.toContainElement(tooltip);
    expect(tooltip).toHaveClass('fixed');
    expect(tooltip.style.left).toBe('114px');
    expect(tooltip.style.top).toBe('116px');

    fireEvent.mouseMove(ers, {
      clientX: window.innerWidth - 10,
      clientY: window.innerHeight - 20,
    });

    expect(tooltip.style.left).toBe(`${window.innerWidth - 290 - 8}px`);
    expect(tooltip.style.top).toBe('');
    expect(tooltip.style.bottom).toBe('32px');
  });

  it('shows the health of the tile by its glyph only', () => {
    renderView('nwp-id');

    expect(tileOf('NWP')).toHaveAccessibleName(/^NWP, Critical\. /);
    expect(
      within(tileOf('NWP')).queryByText('Critical')
    ).not.toBeInTheDocument();
  });

  it.each([
    ['NWP', 'nwp-id'],
    ['NWQ', 'nwq-id'],
  ])('shows the whole tile of %s', (sid, id) => {
    renderView(id);

    const background = tileOf(sid).querySelector('.tn-tile-bg');
    const [x, y, width, height] = tileOf(sid)
      .closest('svg')
      .getAttribute('viewBox')
      .split(' ')
      .map(Number);

    expect(x).toBeLessThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(0);
    expect(x + width).toBeGreaterThanOrEqual(
      Number(background.getAttribute('width'))
    );
    expect(y + height).toBeGreaterThanOrEqual(
      Number(background.getAttribute('height'))
    );
  });

  it('keeps the width of its container whatever it draws', () => {
    renderView('nwp-id');

    expect(screen.getByRole('group', { name: 'NWP topology' })).toHaveClass(
      '[container-type:inline-size]'
    );
  });

  it('wraps the panel below when the whole tile does not fit beside it', () => {
    renderView('nwp-id');
    const svg = tileOf('NWP').closest('svg');
    const canvas = svg.parentElement.parentElement;
    const scrollerPadding = 2 * 8;

    expect(parseFloat(canvas.style.flexBasis)).toBeCloseTo(
      parseFloat(svg.style.minWidth) + scrollerPadding
    );
  });
});

describe('SystemTopologyView in database mode', () => {
  const databaseView = ({ lists, ...props } = {}) => (
    <SystemTopologyView
      topologies={lists ? buildTopologies(lists) : topologies}
      databaseID="hdq-id"
      sapSystemIDs={['nwq-id', 's4q-id']}
      {...props}
    />
  );
  const renderDatabase = ({ route = '/', ...props } = {}) =>
    renderWithRouter(databaseView(props), { route });
  const tileButton = (name) =>
    within(tileOf('HDQ')).getByRole('button', { name });
  const lit = (name) => tileButton(name).classList.contains('tn-lit');
  const zoomPath = () =>
    screen.queryByRole('navigation', { name: 'Zoom path' });

  it('draws only the database side, named after the database', () => {
    renderDatabase();

    expect(
      screen.getByRole('group', { name: 'HDQ topology' })
    ).toBeInTheDocument();
    expect(tileOf('HDQ')).toHaveAccessibleName(/^HDQ, Warning\. /);
    [
      'Database HDQ',
      'Instance HDB00 on vmhdq01',
      'Instance HDB00 on vmhdq02',
      'Host vmhdq01',
      'Host vmhdq02',
      'Cluster hana_cluster_hdq',
    ].forEach((name) => expect(tileButton(name)).toBeInTheDocument());
    expect(
      within(tileOf('HDQ')).queryByRole('button', { name: 'Application' })
    ).not.toBeInTheDocument();
    expect(
      within(tileOf('HDQ')).queryByRole('button', { name: /^Host vmnwq/ })
    ).not.toBeInTheDocument();
  });

  it('opens every SAP system using the database from its box', async () => {
    const user = userEvent.setup();
    renderDatabase();

    expect(
      within(tileOf('HDQ')).getByText('SAP systems using HDQ')
    ).toBeInTheDocument();
    expect(
      within(tileOf('HDQ'))
        .getAllByRole('link')
        .map((link) => link.getAttribute('aria-label'))
    ).toEqual(['Go to NWQ', 'Go to S4Q']);

    await user.click(
      within(tileOf('HDQ')).getByRole('link', { name: 'Go to S4Q' })
    );

    expect(window.location.pathname).toBe('/sap_systems/s4q-id');
  });

  it('opens a SAP system from its box with the keyboard', async () => {
    const user = userEvent.setup();
    renderDatabase();
    const box = within(tileOf('HDQ')).getByRole('link', { name: 'Go to NWQ' });

    act(() => box.focus());
    await user.keyboard('{Enter}');

    expect(window.location.pathname).toBe('/sap_systems/nwq-id');
  });

  it('opens the panel on the database tier', () => {
    renderDatabase({ route: '/databases/hdq-id' });

    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();
    expect(
      within(panelOf('HDQ')).getByText('Used by NWQ and S4Q')
    ).toBeInTheDocument();
    expect(linksOf(panelOf('HDQ'))).toEqual([
      '/sap_systems/nwq-id',
      '/sap_systems/s4q-id',
    ]);
    expect(zoomPath()).not.toBeInTheDocument();
  });

  it('lights the whole drawing at first, with the database panel', () => {
    const { container } = renderDatabase();

    expect(container.querySelector('.tn-body')).not.toHaveClass('tn-spotlit');
    expect(container.querySelector('.tn-body .tn-lit')).not.toBeInTheDocument();
    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();
  });

  it('spotlights a clicked piece, and lights everything again when going up', async () => {
    const user = userEvent.setup();
    const { container } = renderDatabase();

    await user.click(tileButton('Host vmhdq01'));

    expect(container.querySelector('.tn-body')).toHaveClass('tn-spotlit');
    expect(lit('Host vmhdq01')).toBe(true);

    await user.keyboard('{Escape}');

    expect(container.querySelector('.tn-body')).not.toHaveClass('tn-spotlit');
    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();
  });

  it('has no header node: the database bar is the root of the drawing', () => {
    const { container } = renderDatabase();

    expect(
      within(tileOf('HDQ')).queryByText('HANA database, 2 instances')
    ).not.toBeInTheDocument();
    expect(container.querySelector('.tn-sid1')).not.toBeInTheDocument();
    expect(container.querySelector('.tn-sep')).not.toBeInTheDocument();
    expect(
      container.querySelector('[data-edge^="sys>"]')
    ).not.toBeInTheDocument();
    expect(
      tileOf('HDQ').querySelector('use[x="16"][y="16"]')
    ).not.toBeInTheDocument();
  });

  it('shows the health of the database itself on its bar and in the panel header, while its cluster stays red', () => {
    const lists = demoTopologyLists();
    renderDatabase({
      lists: {
        ...lists,
        databases: lists.databases.map((database) =>
          database.sid === 'HDQ' ? { ...database, health: 'passing' } : database
        ),
        clusters: lists.clusters.map((cluster) =>
          cluster.name === 'hana_cluster_hdq'
            ? { ...cluster, health: 'critical' }
            : cluster
        ),
      },
    });
    const header = panelHeading('HDQ', 'Database HDQ').closest('.flex');

    expect(tileOf('HDQ')).toHaveAccessibleName(/^HDQ, Passing\. /);
    expect(tileButton('Database HDQ')).toHaveClass('tn-h-passing');
    expect(within(header).getByText('Passing')).toBeInTheDocument();
    expect(tileButton('Cluster hana_cluster_hdq')).toHaveClass('tn-h-critical');
  });

  it('goes back to the database tier from a piece, with Escape or the zoom path', async () => {
    const user = userEvent.setup();
    const { container } = renderDatabase();

    await user.click(tileButton('Host vmhdq01'));

    expect(panelHeading('HDQ', 'vmhdq01')).toBeInTheDocument();
    expect(container.querySelector('.tn-l2')).not.toBeInTheDocument();
    expect(container.querySelector('.tn-body')).toHaveClass('tn-spotlit');

    await user.keyboard('{Escape}');

    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();
    expect(container.querySelector('.tn-body')).not.toHaveClass('tn-spotlit');

    await user.click(tileButton('Instance HDB00 on vmhdq02'));

    expect(zoomPath()).toHaveTextContent('HDQ/HDB00');

    await user.click(within(zoomPath()).getByRole('button', { name: 'HDQ' }));

    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();
  });

  it('goes back to the database tier from a problem', async () => {
    const user = userEvent.setup();
    renderDatabase();

    await user.click(tileButton('Instance HDB00 on vmhdq02'));
    await user.click(
      panelButton('HDQ', 'HDQ HDB00, warning, hits NWQ and S4Q')
    );

    expect(panelHeading('HDQ', 'HDQ HDB00')).toBeInTheDocument();
    expect(linksOf(panelOf('HDQ'))).toEqual(
      expect.arrayContaining(['/sap_systems/nwq-id', '/sap_systems/s4q-id'])
    );

    await user.click(
      within(
        within(panelOf('HDQ')).getByRole('navigation', { name: 'Zoom path' })
      ).getByRole('button', { name: 'HDQ' })
    );

    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();
  });

  it('previews a piece hovered in the panel', async () => {
    const user = userEvent.setup();
    renderDatabase();

    await user.hover(panelButton('HDQ', /^HDB00 on vmhdq02/));

    expect(lit('Host vmhdq02')).toBe(true);
    expect(lit('Host vmhdq01')).toBe(false);
  });

  it('highlights a hovered piece and tells what it is', async () => {
    const user = userEvent.setup();
    renderDatabase();

    await user.hover(tileButton('Instance HDB00 on vmhdq02'));

    expect(tileButton('Host vmhdq02')).toHaveClass('tn-hl');
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Secondary HANA instance, status YELLOW on vmhdq02'
    );
  });

  it('keeps the focus when the lists update', async () => {
    const user = userEvent.setup();
    const { rerender } = renderDatabase();

    await user.click(tileButton('Host vmhdq01'));
    rerender(databaseView({ lists: demoTopologyLists() }));

    expect(panelHeading('HDQ', 'vmhdq01')).toBeInTheDocument();
  });

  it('falls back to the database tier when the focused node is gone', async () => {
    const user = userEvent.setup();
    const lists = demoTopologyLists();
    const { rerender } = renderDatabase();

    await user.click(tileButton('Host vmhdq02'));
    rerender(
      databaseView({
        lists: {
          ...lists,
          hosts: lists.hosts.filter(({ id }) => id !== 'vmhdq02-id'),
        },
      })
    );

    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();
  });

  it('shows the whole drawing', () => {
    renderDatabase();

    const background = tileOf('HDQ').querySelector('.tn-tile-bg');
    const [x, y, width, height] = tileOf('HDQ')
      .closest('svg')
      .getAttribute('viewBox')
      .split(' ')
      .map(Number);

    expect(x + width).toBeGreaterThanOrEqual(
      Number(background.getAttribute('width'))
    );
    expect(y + height).toBeGreaterThanOrEqual(
      Number(background.getAttribute('height'))
    );
  });

  it('draws the database without the band when no SAP system uses it', () => {
    renderDatabase({ sapSystemIDs: [] });

    [
      'Database HDQ',
      'Instance HDB00 on vmhdq01',
      'Host vmhdq02',
      'Cluster hana_cluster_hdq',
    ].forEach((name) => expect(tileButton(name)).toBeInTheDocument());
    expect(within(tileOf('HDQ')).queryByRole('link')).not.toBeInTheDocument();
    expect(
      within(tileOf('HDQ')).queryByText('SAP systems using HDQ')
    ).not.toBeInTheDocument();
    expect(panelHeading('HDQ', 'Database HDQ')).toBeInTheDocument();
    expect(
      within(panelOf('HDQ')).getByText('Used by no SAP system')
    ).toBeInTheDocument();
  });

  it('draws nothing for a database without instances', () => {
    const { container } = renderDatabase({
      databaseID: 'missing-id',
      sapSystemIDs: [],
    });

    expect(container).toBeEmptyDOMElement();
  });
});

describe('SystemTopologyView in cluster mode', () => {
  const clusterView = ({
    lists,
    clusterID = 'nwp_cluster-id',
    ...props
  } = {}) => (
    <SystemTopologyView
      topologies={lists ? buildTopologies(lists) : topologies}
      clusterID={clusterID}
      {...props}
    />
  );
  const renderCluster = ({ route = '/', ...props } = {}) =>
    renderWithRouter(clusterView(props), { route });
  const tileButton = (name, sid = 'nwp_cluster') =>
    within(tileOf(sid)).getByRole('button', { name });
  const tileLink = (name, sid = 'nwp_cluster') =>
    within(tileOf(sid)).getByRole('link', { name });
  const lit = (name) => tileButton(name).classList.contains('tn-lit');
  const zoomPath = () =>
    screen.queryByRole('navigation', { name: 'Zoom path' });
  const withNwpCluster = (lists, change) => ({
    ...lists,
    clusters: lists.clusters.map((cluster) =>
      cluster.id === 'nwp_cluster-id' ? change(cluster) : cluster
    ),
  });

  beforeEach(() => {
    window.matchMedia = (query) => ({ matches: query.includes('reduce') });
  });

  afterEach(() => {
    delete window.matchMedia;
  });

  it('draws the cluster with its nodes, named after the cluster', () => {
    renderCluster();

    expect(
      screen.getByRole('group', { name: 'nwp_cluster topology' })
    ).toBeInTheDocument();
    expect(tileOf('nwp_cluster')).toHaveAccessibleName(
      /^nwp_cluster, Critical\. /
    );
    [
      'Instance ASCS 00 on vmnwp01',
      'Instance ERS 10 on vmnwp02',
      'Host vmnwp01',
      'Host vmnwp02',
    ].forEach((name) => expect(tileButton(name)).toBeInTheDocument());
    expect(
      within(tileOf('nwp_cluster')).getByText('ASCS/ERS')
    ).toBeInTheDocument();
    expect(
      within(tileOf('nwp_cluster')).getByText('Azure, 2 nodes, 9 resources')
    ).toBeInTheDocument();
  });

  it('shows the role, the status, the addresses and the resources of each node', () => {
    renderCluster();
    const host = within(tileButton('Host vmnwp02'));

    expect(tileButton('Instance ASCS 00 on vmnwp01')).toHaveTextContent(
      'ASCS 00MESSAGESERVER, ENQUE'
    );
    [
      'Online',
      '10.80.1.22',
      '10.80.1.26',
      '/usr/sap/NWP/ERS10',
      'Resources',
      'SAPInstance',
    ].forEach((text) => expect(host.getByText(text)).toBeInTheDocument());
    expect(host.getByText('Stopped')).toHaveClass('tn-bad');
  });

  it('opens the SAP system it protects from its box', async () => {
    const user = userEvent.setup();
    renderCluster();

    expect(
      within(tileOf('nwp_cluster')).getByText(
        'SAP system this cluster protects'
      )
    ).toBeInTheDocument();

    await user.click(tileLink('Go to NWP'));

    expect(window.location.pathname).toBe('/sap_systems/nwp-id');
  });

  it('opens the page of a host from its name with the keyboard', async () => {
    const user = userEvent.setup();
    renderCluster();
    const name = tileLink('Go to vmnwp02');

    act(() => name.focus());
    await user.keyboard('{Enter}');

    expect(window.location.pathname).toBe('/hosts/vmnwp02-id');
  });

  it('opens the database a HANA cluster protects, and draws the replication between its sites', async () => {
    const user = userEvent.setup();
    renderCluster({ clusterID: 'hana_cluster_hdp-id' });
    const tile = within(tileOf('hana_cluster_hdp'));

    expect(tile.getByText('HANA Scale Up Perf. Opt.')).toBeInTheDocument();
    expect(
      tileButton('Instance HDB00 on vmhdp01', 'hana_cluster_hdp')
    ).toHaveTextContent('Site NBGPrimary');
    expect(
      tileButton('Instance HDB00 on vmhdp02', 'hana_cluster_hdp')
    ).toHaveTextContent('Site WDFSecondary');
    expect(tile.getByText('sync, logreplay')).toBeInTheDocument();
    expect(tile.getByText('SOK')).toBeInTheDocument();
    expect(
      tile.getByText('Database this cluster protects')
    ).toBeInTheDocument();

    await user.click(tileLink('Go to HDP', 'hana_cluster_hdp'));

    expect(window.location.pathname).toBe('/databases/hdp-id');
  });

  it('opens the panel on the cluster', () => {
    renderCluster({ route: '/clusters/nwp_cluster-id' });

    expect(panelHeading('nwp_cluster', 'nwp_cluster')).toBeInTheDocument();
    expect(
      within(panelOf('nwp_cluster')).getByText('ASCS/ERS cluster')
    ).toBeInTheDocument();
    expect(
      within(panelOf('nwp_cluster')).getByRole('heading', {
        name: 'SAP system',
      })
    ).toBeInTheDocument();
    expect(linksOf(panelOf('nwp_cluster'))).toEqual(['/sap_systems/nwp-id']);
    expect(panelButton('nwp_cluster', /^vmnwp02/)).toBeInTheDocument();
    expect(zoomPath()).not.toBeInTheDocument();
  });

  it('lights the whole drawing at first', () => {
    const { container } = renderCluster();

    expect(container.querySelector('.tn-body')).not.toHaveClass('tn-spotlit');
    expect(container.querySelector('.tn-body .tn-lit')).not.toBeInTheDocument();
  });

  it('shows the health of the cluster itself in the frame header and the panel header, and a failing piece by its path', () => {
    const lists = demoTopologyLists();
    renderCluster({
      lists: {
        ...withNwpCluster(lists, (cluster) => ({
          ...cluster,
          health: 'passing',
        })),
        applicationInstances: lists.applicationInstances.map((instance) => ({
          ...instance,
          status: 'green',
        })),
        hosts: lists.hosts.map((host) =>
          host.id === 'vmnwp01-id' ? { ...host, health: 'warning' } : host
        ),
      },
    });
    const header = panelHeading('nwp_cluster', 'nwp_cluster').closest('.flex');

    expect(tileOf('nwp_cluster')).toHaveAccessibleName(
      /^nwp_cluster, Passing\. /
    );
    expect(
      tileOf('nwp_cluster').querySelector('.tn-cframe use').getAttribute('href')
    ).toMatch(/-passing$/);
    expect(
      within(tileOf('nwp_cluster')).queryByText('Passing')
    ).not.toBeInTheDocument();
    expect(within(header).getByText('Passing')).toBeInTheDocument();
    expect(tileButton('Host vmnwp01')).toHaveClass('tn-h-warning');
    expect(
      tileOf('nwp_cluster').querySelector(
        '[data-edge="app:nwp-id:vmnwp01-id:00>host:vmnwp01-id"]'
      )
    ).toHaveClass('tn-cause', 'tn-c-warning');
  });

  it('opens the panel of a clicked host and spotlights it in place, then goes back with Escape', async () => {
    const user = userEvent.setup();
    const { container } = renderCluster();
    const svg = tileOf('nwp_cluster').closest('svg');
    const wholeDrawing = svg.getAttribute('viewBox');

    await user.click(tileButton('Host vmnwp02'));

    expect(panelHeading('nwp_cluster', 'vmnwp02')).toBeInTheDocument();
    expect(container.querySelector('.tn-body')).toHaveClass('tn-spotlit');
    expect(lit('Host vmnwp02')).toBe(true);
    expect(lit('Instance ERS 10 on vmnwp02')).toBe(true);
    expect(lit('Host vmnwp01')).toBe(false);
    expect(svg.getAttribute('viewBox')).toBe(wholeDrawing);
    expect(container.querySelector('.tn-l2')).not.toBeInTheDocument();
    expect(zoomPath()).toHaveTextContent('nwp_cluster/vmnwp02');

    await user.keyboard('{Escape}');

    expect(panelHeading('nwp_cluster', 'nwp_cluster')).toBeInTheDocument();
    expect(container.querySelector('.tn-body')).not.toHaveClass('tn-spotlit');
  });

  it('opens the panel of a role bar, and its probable cause', async () => {
    const user = userEvent.setup();
    renderCluster();

    await user.click(tileButton('Instance ERS 10 on vmnwp02'));

    expect(panelHeading('nwp_cluster', 'ERS 10')).toBeInTheDocument();
    expect(lit('Host vmnwp02')).toBe(true);

    await user.click(
      panelButton('nwp_cluster', 'NWP ERS 10, critical, hits NWP')
    );

    expect(panelHeading('nwp_cluster', 'NWP ERS 10')).toBeInTheDocument();
    expect(
      within(panelOf('nwp_cluster')).getByText(
        'sapcontrol -nr 10 -function GetProcessList'
      )
    ).toBeInTheDocument();
  });

  it('shows the probable cause of the cluster from its panel', async () => {
    const user = userEvent.setup();
    renderCluster();

    await user.click(
      panelButton('nwp_cluster', 'nwp_cluster, critical, hits NWP')
    );

    expect(
      within(panelOf('nwp_cluster')).getByText(
        'crm resource cleanup rsc_sap_NWP_ERS10'
      )
    ).toBeInTheDocument();

    await user.click(
      within(
        within(panelOf('nwp_cluster')).getByRole('navigation', {
          name: 'Zoom path',
        })
      ).getByRole('button', { name: 'nwp_cluster' })
    );

    expect(
      within(panelOf('nwp_cluster')).getByText('ASCS/ERS cluster')
    ).toBeInTheDocument();
  });

  it('goes back to the cluster from the cluster row of a host panel', async () => {
    const user = userEvent.setup();
    renderCluster();

    await user.click(tileButton('Host vmnwp01'));
    await user.click(panelButton('nwp_cluster', /^nwp_cluster.+/));

    expect(
      within(panelOf('nwp_cluster')).getByText('ASCS/ERS cluster')
    ).toBeInTheDocument();
    expect(zoomPath()).not.toBeInTheDocument();
  });

  it('previews a host hovered in the panel', async () => {
    const user = userEvent.setup();
    renderCluster();

    await user.hover(panelButton('nwp_cluster', /^vmnwp02/));

    expect(lit('Host vmnwp02')).toBe(true);
    expect(lit('Host vmnwp01')).toBe(false);
  });

  it('highlights a hovered piece with its links and tells what it is', async () => {
    const user = userEvent.setup();
    renderCluster();

    await user.hover(tileButton('Instance ERS 10 on vmnwp02'));

    expect(tileButton('Host vmnwp02')).toHaveClass('tn-hl');
    expect(tileLink('Go to vmnwp02')).toHaveClass('tn-hl');
    expect(tileLink('Go to vmnwp01')).not.toHaveClass('tn-hl');
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'ERS instance, status RED on vmnwp02'
    );
  });

  it('hides the link to the page already open', async () => {
    const user = userEvent.setup();
    const { container } = renderCluster({ route: '/clusters/nwp_cluster-id' });

    expect(linksOf(container)).not.toContain('/clusters/nwp_cluster-id');

    await user.click(tileButton('Host vmnwp01'));

    expect(linksOf(panelOf('nwp_cluster'))).toContain('/hosts/vmnwp01-id');
  });

  it.each(['nwp_cluster-id', 'hana_cluster_hdp-id'])(
    'explains the glyphs, the names and the failure path under the drawing of %s',
    (clusterID) => {
      renderCluster({ clusterID });

      expect(
        within(screen.getByRole('list', { name: 'Legend' }))
          .getAllByRole('listitem')
          .map(({ textContent }) => textContent)
      ).toEqual([
        'Passing',
        'Warning',
        'Critical',
        'Green name opens its page',
        'Dashed box: outside this view, opens its page',
        'Path from a failing piece',
      ]);
    }
  );

  it('shows the whole drawing', () => {
    renderCluster();

    const background = tileOf('nwp_cluster').querySelector('.tn-tile-bg');
    const [x, y, width, height] = tileOf('nwp_cluster')
      .closest('svg')
      .getAttribute('viewBox')
      .split(' ')
      .map(Number);

    expect(x).toBeLessThanOrEqual(0);
    expect(y).toBeLessThanOrEqual(0);
    expect(x + width).toBeGreaterThanOrEqual(
      Number(background.getAttribute('width'))
    );
    expect(y + height).toBeGreaterThanOrEqual(
      Number(background.getAttribute('height'))
    );
  });

  it('draws a box for every SAP system of a multi-SID cluster, and the roles of each SID on its nodes', () => {
    renderCluster({ lists: demoMultiSidLists() });

    expect(
      within(tileOf('nwp_cluster'))
        .getAllByRole('link', { name: /^Go to [A-Z0-9]{3}$/ })
        .map((link) => link.getAttribute('aria-label'))
    ).toEqual(['Go to NWP', 'Go to NWQ']);
    expect(tileButton('Instance ASCS 20 on vmnwp02')).toHaveTextContent(
      'NWQ ASCS 20'
    );
    expect(tileButton('Instance ERS 30 on vmnwp01')).toHaveTextContent(
      'NWQ ERS 30'
    );
  });

  it('draws nothing for a cluster without details', () => {
    const { container } = renderCluster({
      lists: withNwpCluster(demoTopologyLists(), (cluster) => ({
        ...cluster,
        details: null,
      })),
    });

    expect(container).toBeEmptyDOMElement();
  });
});

describe('SystemTopology', () => {
  const lists = demoTopologyLists();
  const state = {
    sapSystemsList: {
      sapSystems: lists.sapSystems,
      applicationInstances: lists.applicationInstances,
    },
    databasesList: {
      databases: lists.databases,
      databaseInstances: lists.databaseInstances,
    },
    hostsList: { hosts: lists.hosts },
    clustersList: { clusters: lists.clusters },
  };

  it('shows the topology of the SAP system from the store', () => {
    const [statefulTopology] = withState(
      <SystemTopology sapSystemID="nwq-id" initialNodeKey="tier:db" />,
      state
    );
    renderWithRouter(statefulTopology);

    expect(tileOf('NWQ')).toBeInTheDocument();
    expect(panelHeading('NWQ', 'Database HDQ')).toBeInTheDocument();
  });

  it('shows a loader instead of the topology while the lists load', () => {
    const [statefulTopology] = withState(
      <SystemTopology sapSystemID="nwq-id" />,
      { ...state, hostsList: { ...state.hostsList, loading: true } }
    );
    renderWithRouter(statefulTopology);

    expect(screen.getByText('Loading topology...')).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('shows no loader once the lists have loaded', () => {
    const [statefulTopology] = withState(
      <SystemTopology sapSystemID="nwq-id" />,
      state
    );
    renderWithRouter(statefulTopology);

    expect(screen.queryByText('Loading topology...')).not.toBeInTheDocument();
    expect(tileOf('NWQ')).toBeInTheDocument();
  });

  it('shows nothing for an unknown SAP system', () => {
    const [statefulTopology] = withState(
      <SystemTopology sapSystemID="unknown-id" />,
      state
    );
    const { container } = renderWithRouter(statefulTopology);

    expect(container).toBeEmptyDOMElement();
  });
});
