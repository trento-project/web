// SPDX-FileCopyrightText: SUSE LLC
// SPDX-License-Identifier: GPL-3.0-or-later

import React from 'react';

export function GlyphDefs() {
  return (
    <defs>
      <symbol id="tn-g-passing" viewBox="0 0 20 20">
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
      <symbol id="tn-g-warning" viewBox="0 0 20 20">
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
      <symbol id="tn-g-critical" viewBox="0 0 20 20">
        <circle cx="10" cy="10" r="9" fill="#EF4444" />
        <path
          d="M6.7 6.7l6.6 6.6M13.3 6.7l-6.6 6.6"
          stroke="#fff"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </symbol>
      <symbol id="tn-g-unknown" viewBox="0 0 20 20">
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
    </defs>
  );
}

export function Glyph({ health = 'unknown', x, y, size }) {
  return (
    <use href={`#tn-g-${health}`} x={x} y={y} width={size} height={size} />
  );
}

export function HtmlGlyph({ health = 'unknown', className = 'w-4 h-4' }) {
  return (
    <svg className={`${className} flex-none inline-block`} aria-hidden="true">
      <use href={`#tn-g-${health}`} />
    </svg>
  );
}
