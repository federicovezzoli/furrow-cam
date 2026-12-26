# ADR-0103: Drawings from model on the bottom side

- **Status:** Accepted
- **Date:** 2026-12-25
- **Deciders:** Federico Vezzoli
- **Related:** PRD-0005 (S14), PRD-0011 (B8), ADR-0060, ADR-0094; issues #360, #665, #741. Supersedes in part ADR-0094 (a two-sided project's bottom faces are not drawn).

## Context

*Drawings from model* (ADR-0094) draws the faces looking up: one shape per flat level, on layers such as `Z -6 mm`, and the outline. Since bottom-side profiles, pockets, drilling and engraving (PRD-0011 B8, #360), a two-sided project can cut the faces looking down, but they had no drawing to cut: the user redrew them by hand. On a 34 × 180 × 225 mm lamp side panel, face up, the drawing has one level (`Z 0`); turned over, the part has three (`Z 0`, `Z −9 mm`, `Z −26 mm`).

## Options considered

1. **Draw the side in view.** The button and the MCP tool draw the side the viewport shows, as new operations go on that side (ADR-0060).
2. **Always draw both sides** in one drawing, the bottom levels on their own layers. One click, but the top-side layers would be measured from two faces at once, and a one-sided project would get layers it can't cut.
3. **A separate button for the bottom.** Clearer at a glance, but a second control for what the side switch already says.

## Decision

- **The side in view is drawn** (option 1). In a one-sided project, or with the top side in view, nothing changes. With the bottom side in view, the faces looking down are drawn as the model is seen from below (`bottomModelTransform`, ADR-0060): levels highest first, measured from the bottom face (`Z 0`, `Z -9 mm`, …), round holes as circles, and the outline of the model seen from below.
- **The drawing lies in the stock's coordinates**, as every drawing does: the paths are mapped back with `flipPoint2`, mirrored, so a bottom-side operation on them is flipped with its shapes and cuts where the faces are (ADR-0060).
- **It is named after the file and the side** ("lamp.stl, bottom"), one drawing and one undo step, as on the top. A model with no face looking down gets its own message.
- **The MCP tool `drawings_from_model`** takes an optional `side`, `top` by default, and refuses `bottom` in a one-sided project, as `get_top_view` does.
- **Implementation:** `modelFlatFaces` takes an optional flip; the mesh worker's `faces` request carries it. The workspace adds nothing if the stock's size or flip axis changed while the worker ran, as when the model moved.

## Consequences

- Bottom-side pockets, profiles and drilling get their targets from the model, at the model's floors, in the viewport and in the simulation.
- Drawings made from the top, and one-sided projects, don't change.
- Changing the flip axis or the stock's size afterwards leaves a bottom-side drawing where it was, as moving a model leaves its drawings (ADR-0094).
