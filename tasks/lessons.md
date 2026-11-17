# Lessons

Patterns from corrections and bug reports, so the same mistake is not made twice.

## Check empty and filtered states, not only the seeded happy path (11/17)

- **What happened:** after the "Evening sky" restyle, the "nothing here" message on the Moments and People maps sat on top of the You node. Screenshots had only covered the seeded demo, where every filter has results, so it was missed.
- **Root cause:** an overlay was centred on the canvas, which is also where the map centres You.
- **Rule:** when changing a screen's look or layout, also capture it (1) with a filter that matches nothing, (2) for a brand-new account with one post, and (3) with long names. Starting a new interest while posting is the quick way to get an empty filter in the demo.
- **Rule:** measure overlap, don't eyeball it. `coveredPairs()` in `e2e/helpers.ts` lists every node, label, line label and floating control that covers another; `e2e/clutter.spec.ts` runs it on the busiest maps. Add a map there when adding one.
- **Rule:** never hardcode how much room a docked card needs; pass `onHeight` from `DockCard` into the canvas inset.
- **Rule:** nothing floats over the middle of a map. Messages go in the docked card slot, with the canvas `inset` reserving room for it.
