// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { buildTopologies } from './model';
import { demoTopologyLists } from './demoTopology';
import { HEALTH_LABELS, issuesOf, neighbourSub } from './labels';

describe('SystemTopology labels', () => {
  it('has no maintenance wording', () => {
    expect(HEALTH_LABELS).not.toHaveProperty('maintenance');
  });

  describe('neighbourSub', () => {
    it('counts the instances and names the tenant of a neighbour', () => {
      expect(neighbourSub({ instances: 2, tenant: 'DB2' })).toBe(
        '2 instances, tenant DB2'
      );
    });

    it('leaves the tenant out when there is none', () => {
      expect(neighbourSub({ instances: 3, tenant: null })).toBe('3 instances');
      expect(neighbourSub({ instances: 1, tenant: '' })).toBe('1 instance');
    });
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
