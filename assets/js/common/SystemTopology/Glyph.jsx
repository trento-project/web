// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React, { createContext, use } from 'react';

export const GlyphPrefixContext = createContext('tn-g');

export function GlyphDefs() {
  const prefix = use(GlyphPrefixContext);
  return (
    <defs>
      <symbol id={`${prefix}-passing`} viewBox="0 0 20 20">
        <circle cx="10" cy="10" r="9" fill="#30BA78" />
        <path
          d="M5.8 10.4l2.8 2.8 5.6-5.8"
          fill="none"
          stroke="#fff"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </symbol>
      <symbol id={`${prefix}-warning`} viewBox="0 0 20 20">
        <path
          d="M10 2.2 18.6 17.4H1.4z"
          fill="#EAB308"
          stroke="#EAB308"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M10 7.4v4.4"
          stroke="#fff"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <circle cx="10" cy="14.6" r="1.25" fill="#fff" />
      </symbol>
      <symbol id={`${prefix}-critical`} viewBox="0 0 20 20">
        <circle cx="10" cy="10" r="9" fill="#EF4444" />
        <path
          d="M6.7 6.7l6.6 6.6M13.3 6.7l-6.6 6.6"
          stroke="#fff"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </symbol>
      <symbol id={`${prefix}-unknown`} viewBox="0 0 20 20">
        <circle cx="10" cy="10" r="9" fill="#9CA3AF" />
        <path
          d="M7.6 7.8a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="10" cy="14.8" r="1.2" fill="#fff" />
      </symbol>
      <pattern
        id={`${prefix}-dots`}
        width="22"
        height="22"
        patternUnits="userSpaceOnUse"
      >
        <circle cx="1.5" cy="1.5" r="1.1" fill="#D5DDD9" />
      </pattern>
    </defs>
  );
}

export function Glyph({ health = 'unknown', x, y, size }) {
  const prefix = use(GlyphPrefixContext);
  return (
    <use href={`#${prefix}-${health}`} x={x} y={y} width={size} height={size} />
  );
}

export function HtmlGlyph({ health = 'unknown', className = 'w-4 h-4' }) {
  const prefix = use(GlyphPrefixContext);
  return (
    <svg className={`${className} flex-none inline-block`} aria-hidden="true">
      <use href={`#${prefix}-${health}`} />
    </svg>
  );
}
