// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import { useLayoutEffect, useRef } from 'react';

const DURATION = 750;

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export default function useViewBox(svgRef, box) {
  const currentRef = useRef(null);
  const frameRef = useRef(0);
  const { x: boxX, y: boxY, w: boxW, h: boxH } = box || {};

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg || boxW === undefined) return undefined;
    const target = { x: boxX, y: boxY, w: boxW, h: boxH };
    const set = (next) => {
      currentRef.current = next;
      svg.setAttribute('viewBox', `${next.x} ${next.y} ${next.w} ${next.h}`);
    };
    const from = currentRef.current;
    if (
      !from ||
      prefersReducedMotion() ||
      typeof requestAnimationFrame !== 'function'
    ) {
      set(target);
      return undefined;
    }
    const start = performance.now();
    const fromCenter = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
    const toCenter = { x: target.x + target.w / 2, y: target.y + target.h / 2 };
    const sameScale =
      Math.abs(from.w - target.w) / Math.max(from.w, target.w) < 0.05;
    const step = (now) => {
      const t = Math.min(1, (now - start) / DURATION);
      const eased = easeInOutCubic(t);
      const w = from.w * (target.w / from.w) ** eased;
      const h = from.h * (target.h / from.h) ** eased;
      const progress = sameScale ? eased : (from.w - w) / (from.w - target.w);
      const x = fromCenter.x + (toCenter.x - fromCenter.x) * progress;
      const y = fromCenter.y + (toCenter.y - fromCenter.y) * progress;
      set({ x: x - w / 2, y: y - h / 2, w, h });
      if (t < 1) frameRef.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameRef.current);
  }, [svgRef, boxX, boxY, boxW, boxH]);
}
