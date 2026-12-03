// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { renderHook } from '@testing-library/react';

import useViewBox from './useViewBox';

const viewBoxOf = (svg) => svg.getAttribute('viewBox').split(' ').map(Number);

describe('useViewBox', () => {
  let frames;
  let now;

  beforeEach(() => {
    let lastFrame = 0;
    frames = new Map();
    now = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => now);
    jest
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback) => {
        lastFrame += 1;
        frames.set(lastFrame, callback);
        return lastFrame;
      });
    jest
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation((frame) => frames.delete(frame));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const runFramesAt = (time) => {
    now = time;
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(time));
  };

  it('finishes the glide on time when an equal box comes again', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const svgRef = { current: svg };
    const target = { x: 100, y: 50, w: 100, h: 50 };
    const { rerender } = renderHook(({ box }) => useViewBox(svgRef, box), {
      initialProps: { box: { x: 0, y: 0, w: 400, h: 200 } },
    });

    rerender({ box: target });
    runFramesAt(375);

    expect(viewBoxOf(svg)).not.toEqual([100, 50, 100, 50]);

    rerender({ box: { ...target } });
    runFramesAt(750);

    expect(viewBoxOf(svg)).toEqual([100, 50, 100, 50]);
  });
});
