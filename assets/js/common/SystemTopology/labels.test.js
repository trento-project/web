// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { buildTopologies } from './model';
import { demoTopologyLists } from './demoTopology';
import { HEALTH_LABELS, issuesOf } from './labels';

describe('SystemTopology labels', () => {
  it('has no maintenance wording', () => {
    expect(HEALTH_LABELS).not.toHaveProperty('maintenance');
  });

  describe('issuesOf', () => {
    it('describes the worst problem of each SAP system', () => {
      const issues = issuesOf(buildTopologies(demoTopologyLists()));

      expect(issues.get('nwp-id')).toEqual({
        health: 'critical',
        text: expect.stringContaining('NWP'),
      });
      expect(issues.get('nwd-id')).toEqual({
        health: 'passing',
        text: 'All pieces passing',
      });
    });

    it('returns the same issue objects for the same topologies', () => {
      const topologies = buildTopologies(demoTopologyLists());

      expect(issuesOf(topologies).get('nwp-id')).toBe(
        issuesOf(topologies).get('nwp-id')
      );
    });
  });
});
