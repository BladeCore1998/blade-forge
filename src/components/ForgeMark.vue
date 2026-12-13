<template>
  <svg data-forge-mark viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
    <path data-blade-symbol d="M1 18 12 7 47 2 34 15 17 18 32 10Z" />
    <path data-forge-bench d="M1 22H47L38 31H32V36H16V31H10Z" />
    <path d="M11 39H37L43 45H5Z" />
  </svg>
</template>

<style scoped>
svg { width: 34px; height: auto; aspect-ratio: 1; color: var(--acid); flex: none; overflow: visible; }

a:is(:hover, :focus-visible) [data-forge-bench] {
  fill: #e3ff9e;
  filter: drop-shadow(0 0 4px #c1fa4780);
}
@media (prefers-reduced-motion: no-preference) {
  [data-blade-symbol] { transition: transform 220ms ease-out; }
  [data-forge-bench] { transition: fill 180ms, filter 180ms; }
  a:is(:hover, :focus-visible) [data-blade-symbol] { transform: translateY(-3px); }
}
</style>
