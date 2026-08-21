# Context Map

Blade Forge contains a developer-laboratory main site and independently evolving experiment units.

## Contexts

- [Developer Laboratory Main Site](./CONTEXT.md): owns Blade Core's identity, discovery experience, and navigation.
- [Codec Workbench](./tools/codec/CONTEXT.md): owns the encoding, decoding, conversion, and transient state semantics for `/tools/codec`.
- [JSON Diff Inspector](./tools/json-diff/CONTEXT.md): owns local JSON comparison and inspection semantics for `/tools/json-diff`.
- `tools/<tool>/CONTEXT.md`: every future in-site tool owns its own context and route semantics.

## Relationships

- **Main site -> Experiment unit**: the main site displays a unit's discovery metadata and navigates to its dedicated route or an external project.
- **Experiment unit -> Main site**: a tool can return visitors to the main site to discover another experiment unit.
- **Experiment units**: do not share internal input, output, history, or error state through the main site.
- **Independent service context**: a future service owns its direct root-level prefix, such as `/agent` or `/knowledge`; Nginx routes that prefix to its own application or upstream rather than the Blade Forge SPA fallback.
- **Main site -> Discoverable independent context**: the main site may publish a card only after the context is accessible and relevant; it links to the root prefix without taking ownership of the context's internals.
- **Discoverable independent context -> Main site**: an independent context mounts the Blade Forge global top navigation for cross-context return and discovery, while retaining independent visual language, internal navigation, and state.
