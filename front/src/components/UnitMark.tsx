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
        {unit === 'codec' && (
          <path d="M5 18 15 8h15m-7-5 8 5-8 8M43 30 33 40H18m7 5-8-5 8-8M30 18l6 6-6 6m-12 0-6-6 6-6" />
        )}
        {unit === 'json-diff' && (
          <path d="M14 6h-3c-3 0-3 3-3 5v8l-5 5 5 5v8c0 3 1 5 4 5h2M34 6h3c3 0 3 3 3 5v8l5 5-5 5v8c0 3-1 5-4 5h-2M19 16h10m-10 16h10m-5-5v10" />
        )}
        {unit === 'brief' && (
          <path d="M9 4h21l9 9v31H9ZM29 4v11h10M16 16h6m-6 6h16M17 36v-5m7 5v-9m7 9v-7" />
        )}
        {unit === 'galaxy' && (
          <g>
            <ellipse cx="24" cy="24" rx="23" ry="9" transform="rotate(-32 24 24)" />
            <path d="M10 22a14 14 0 0 1 24-8m4 12a14 14 0 0 1-24 8" />
            <circle cx="24" cy="24" r="3" fill="currentColor" />
          </g>
        )}
        {unit === 'aurora' && <path d="M4 31Q12 31 16 15T24 17T32 23T44 9M4 39Q13 39 17 25T25 27T33 33T44 19" />}
        {unit === 'kaleidoscope' && (
          <g>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <path key={i} transform={'rotate(' + i * 60 + ' 24 24)'} d="M24 24 17 12 24 3 31 12Z" />
            ))}
          </g>
        )}
      </svg>
    </span>
  )
}
