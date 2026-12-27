import type { Experiment } from '../config/site'

export default function UnitMark({ unit }: { unit: Experiment['id'] }) {
  return (
    <span className="unit-mark">
      <svg
        viewBox="0 0 48 48"
        stroke="currentColor"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeWidth="2.6"
        aria-hidden="true"
      >
        {unit === 'brief' && (
          <path d="M9 4h21l9 9v31H9ZM29 4v11h10M16 16h6m-6 6h16M17 36v-5m7 5v-9m7 9v-7" />
        )}
        {unit === 'ask-data' && (
          <path d="M11 6h26a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H23l-10 7v-7h-2a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6ZM15 27v-6m9 6V14m9 13v-9" />
        )}
        {unit === 'workflow' && (
          <g>
            <rect x="16" y="4" width="16" height="12" rx="3" />
            <path d="M24 16v8M10 32v-5q0-3 3-3h22q3 0 3 3v5" />
            <rect x="3" y="32" width="14" height="12" rx="3" />
            <rect x="31" y="32" width="14" height="12" rx="3" />
          </g>
        )}
        {unit === 'kana' && (
          <path d="M6 13q14 1 30-3M19 4q-5 24 2 35M33 15C29 31 17 42 9 38c-9-6 7-21 21-18 17 2 16 20-2 23" />
        )}
        {unit === 'vocabulary' && (
          <path d="M24 11C18 7 11 6 4 8v30c7-2 14-1 20 3 6-4 13-5 20-3V8c-7-2-14-1-20 3v30M9 29l5-14 5 14m-8-5h6m13-7 8-1m-8 7 8-1m-8 7 5-1" />
        )}
        {unit === 'bear' && (
          <g>
            <path d="M8 21a8 8 0 1 1 10-10 22 22 0 0 1 12 0 8 8 0 1 1 10 10q2 4 2 8c0 9-8 14-18 14S6 38 6 29q0-4 2-8Z" />
            <path d="M16 23v2m16-2v2M24 32v3m-3-5h6l-3 2Z" />
            <ellipse cx="24" cy="32" rx="8" ry="6" strokeWidth="2" />
          </g>
        )}
        {unit === 'skyline' && (
          <path d="M3 35h42M7 35V20h8v15m5 0V11h9v24m-4.5-24V4M34 35V24h7v11M4 42h26m6 0h6M11 15a14 14 0 0 1 5-5m17 2a14 14 0 0 1 5 7" />
        )}
        {unit === 'elaina' && (
          <path d="M12 30 19 9a4 4 0 0 1 3-3l14-2-10 9 10 17c-7 4-17 4-24 0ZM14 24c6 3 13 3 19 0M13 27C7 28 3 31 3 34c0 4 9 7 21 7s21-3 21-7c0-3-5-6-11-7" />
        )}
      </svg>
    </span>
  )
}
